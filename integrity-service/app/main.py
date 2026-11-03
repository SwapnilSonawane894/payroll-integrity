import json
import os
import time
import hmac
import logging
from logging.handlers import RotatingFileHandler
from contextlib import asynccontextmanager
from typing import Optional
from datetime import datetime
from enum import Enum
from fastapi import FastAPI, HTTPException, Request, Header, Depends, Body
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from pydantic import BaseModel, Field, field_validator
from starlette.concurrency import run_in_threadpool
from . import config, pipeline, rules, store
from .ml_anomaly import ai_overtime_scorer

RAW_LOG_PATH = config.RAW_LOG_PATH
API_KEY = (os.getenv("INTEGRITY_API_KEY") or "").strip()

if not API_KEY:
    raise RuntimeError("FATAL: INTEGRITY_API_KEY environment variable is mandatory for security.")

AUTH_SER_ENV = os.getenv("AUTHORIZED_SERIALS")
if not AUTH_SER_ENV:
    raise RuntimeError("FATAL: AUTHORIZED_SERIALS environment variable is mandatory.")
AUTHORIZED_SERIALS = {serial.strip() for serial in AUTH_SER_ENV.split(",") if serial.strip()}
if not AUTHORIZED_SERIALS:
    raise RuntimeError("FATAL: AUTHORIZED_SERIALS must contain at least one device serial.")

log_directory = os.path.dirname(RAW_LOG_PATH)
if log_directory:
    os.makedirs(log_directory, exist_ok=True)
raw_logger = logging.getLogger("raw_log")
raw_logger.setLevel(logging.INFO)
raw_logger.addHandler(RotatingFileHandler(
    RAW_LOG_PATH,
    maxBytes=config.RAW_LOG_MAX_BYTES,
    backupCount=config.RAW_LOG_BACKUP_COUNT,
))

class TrustEnum(str, Enum):
    GREEN = "GREEN"
    AMBER = "AMBER"
    RED = "RED"

class OvertimeScoreRequest(BaseModel):
    sn: str = Field(..., min_length=1)
    emp_code: str = Field(..., min_length=1)
    shift_date: str
    total_hours: float = Field(..., ge=0, le=config.MAX_SHIFT_HOURS)
    overtime_hours: float = Field(..., ge=0, le=config.MAX_OVERTIME_HOURS)
    device_trust_state: TrustEnum
    sensor_flags_count: int = Field(0, ge=0)

    @field_validator('shift_date')
    def validate_date(cls, v):
        try:
            datetime.strptime(v, "%Y-%m-%d")
        except ValueError:
            raise ValueError("Date must be YYYY-MM-DD")
        return v

class CommandEnqueueRequest(BaseModel):
    start_time: str
    end_time: str

    @field_validator('start_time', 'end_time')
    def validate_datetime(cls, v):
        try:
            datetime.strptime(v, "%Y-%m-%d %H:%M:%S")
        except ValueError:
            raise ValueError("Must match format YYYY-MM-DD HH:MM:SS")
        return v

def verify_api_key(x_api_key: Optional[str] = Header(None)):
    if not x_api_key or not hmac.compare_digest(x_api_key.encode("utf-8"), API_KEY.encode("utf-8")):
        raise HTTPException(status_code=401, detail="Unauthorized API Key")
    return x_api_key

@asynccontextmanager
async def lifespan(app):
    store.init()
    yield

app = FastAPI(
    lifespan=lifespan,
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
)


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(request: Request, exc: RequestValidationError):
    # Do not echo untrusted request values: NaN/Infinity cannot be serialized
    # as JSON and may otherwise turn an ordinary validation failure into a 500.
    safe_errors = []
    for error in exc.errors():
        safe_errors.append({
            "type": str(error.get("type", "validation_error")),
            "loc": [
                part if isinstance(part, (str, int)) else str(part)
                for part in error.get("loc", ())
            ],
            "msg": str(error.get("msg", "Invalid request")),
        })
    return JSONResponse(status_code=422, content={"detail": safe_errors})


@app.middleware("http")
async def enforce_request_body_limit(request: Request, call_next):
    if request.url.path != "/health" and not request.url.path.startswith("/iclock/"):
        request_key = request.headers.get("x-api-key")
        if not request_key or not hmac.compare_digest(
            request_key.encode("utf-8"), API_KEY.encode("utf-8")
        ):
            return JSONResponse(status_code=401, content={"detail": "Unauthorized API Key"})
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > config.MAX_REQUEST_BODY_BYTES:
                return Response(status_code=413, content="Request body too large")
        except ValueError:
            return Response(status_code=400, content="Invalid Content-Length")
    return await call_next(request)

@app.api_route("/iclock/{path:path}", methods=["GET", "POST"])
async def iclock(path: str, request: Request):
    q, t = dict(request.query_params), time.time()
    sn = q.get("SN", "")
    
    body_bytes = await request.body()
    if sn not in AUTHORIZED_SERIALS:
        return PlainTextResponse("ERROR")
    if len(body_bytes) > config.MAX_REQUEST_BODY_BYTES:
        return PlainTextResponse("Request body too large", status_code=413)
        
    body = body_bytes.decode(errors="replace")
    raw_logger.info(json.dumps({"t": t, "m": request.method, "path": path, "q": q, "body": body}))

    try:
        await run_in_threadpool(pipeline.ingest, request.method, path, q, body, t)
    except Exception as e:
        print("ingest error:", repr(e), flush=True)

    endpoint_name = path.split(".")[0]
    if request.method == "GET" and endpoint_name == "cdata":
        return PlainTextResponse(
            f"GET OPTION FROM: {sn}\n"
            f"ErrorDelay={config.DEVICE_ERROR_DELAY}\n"
            f"Delay={config.DEVICE_DELAY}\n"
            f"TransInterval={config.DEVICE_TRANS_INTERVAL}\n"
            "TransFlag=TransData AttLog OpLog\nRealtime=1\n"
        )
    if request.method == "GET" and endpoint_name == "getrequest":
        cmd_id, cmd_str = await run_in_threadpool(pipeline.get_pending_command, sn, t)
        if cmd_id and cmd_str:
            return PlainTextResponse(f"C:{cmd_id}:{cmd_str}\n")
    if endpoint_name == "devicecmd":
        for part in body.replace("&", "\n").splitlines():
            if part.startswith("ID="):
                try:
                    cid = int(part.split("=")[1])
                    ret_code = next((s.split("=")[1] for s in body.replace("&", "\n").splitlines() if s.startswith("Return=")), 0)
                    store.update_cmd_result(cid, ret_code, t)
                except Exception:
                    pass
    return PlainTextResponse("OK")

@app.get("/health")
def health():
    return {"ok": True}

@app.get("/ml/status", dependencies=[Depends(verify_api_key)])
def ml_status():
    res = ai_overtime_scorer.score(config.STANDARD_SHIFT_HOURS, 0.0, "GREEN", 0)
    return {"model_architecture": res.get("baseline_model", "UNKNOWN"), "active_learning_trained": ai_overtime_scorer.supervised_trained}

@app.get("/device/status/{sn}", dependencies=[Depends(verify_api_key)])
def device_status(sn: str):
    hb = store.last_heartbeat(sn)
    return {
        "sn": sn,
        "last_heartbeat": hb,
        "live": (time.time() - hb < config.HEARTBEAT_LIVE_TIMEOUT_S) if hb else False,
    }

@app.get("/trust/{sn}/{day}", dependencies=[Depends(verify_api_key)])
def trust(sn: str, day: str):
    try:
        datetime.strptime(day, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=422, detail="Invalid date format")
    t0, t1 = rules.day_bounds(day, pipeline.OFFSET_S)
    fl = store.flags_between(sn, t0, t1)
    return {"sn": sn, "day": day, **rules.trust_state(fl), "flags": fl}

@app.get("/flags/{sn}", dependencies=[Depends(verify_api_key)])
def flags(sn: str, limit: Optional[int] = None):
    effective_limit = config.DEFAULT_FLAGS_LIMIT if limit is None else limit
    return store.recent_flags(sn, min(max(effective_limit, 1), config.MAX_FLAGS_LIMIT))

@app.post("/cmd/enqueue/{sn}")
def enqueue_manual_query(sn: str, payload: CommandEnqueueRequest, api_key: str = Depends(verify_api_key)):
    st = datetime.strptime(payload.start_time, "%Y-%m-%d %H:%M:%S")
    et = datetime.strptime(payload.end_time, "%Y-%m-%d %H:%M:%S")
    if st >= et:
        raise HTTPException(status_code=422, detail="start_time must be before end_time")
    if (et - st).days > config.MAX_COMMAND_RANGE_DAYS:
        raise HTTPException(
            status_code=422,
            detail=f"Query range cannot exceed {config.MAX_COMMAND_RANGE_DAYS} days",
        )
    cmd_str = f"DATA QUERY ATTLOG StartTime={payload.start_time}\tEndTime={payload.end_time}"
    store.enqueue_device_cmd(sn, cmd_str, time.time())
    return {"status": "ENQUEUED", "command": cmd_str}

@app.post("/ml/score-overtime")
async def score_overtime_anomaly(request: Request, api_key: str = Depends(verify_api_key)):
    body_bytes = await request.body()
    try:
        data = json.loads(body_bytes.decode(errors="replace"))
        payload = OvertimeScoreRequest.model_validate(data)
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid payload format: {str(exc)}")

    result = ai_overtime_scorer.score(
        total_hours=payload.total_hours,
        overtime_hours=payload.overtime_hours,
        device_trust=payload.device_trust_state.value,
        sensor_flags_count=payload.sensor_flags_count
    )
    return {"sn": payload.sn, "emp_code": payload.emp_code, "shift_date": payload.shift_date, "total_hours": payload.total_hours, "overtime_hours": payload.overtime_hours, **result}

@app.post("/ml/score-overtime/batch")
def score_overtime_anomaly_batch(
    payloads: list[OvertimeScoreRequest] = Body(...),
    api_key: str = Depends(verify_api_key),
):
    if not payloads:
        raise HTTPException(status_code=422, detail="At least one scoring request is required")
    results = ai_overtime_scorer.score_batch([
        {
            "total_hours": payload.total_hours,
            "overtime_hours": payload.overtime_hours,
            "device_trust": payload.device_trust_state.value,
            "sensor_flags_count": payload.sensor_flags_count,
        }
        for payload in payloads
    ])
    return [
        {
            "sn": payload.sn,
            "emp_code": payload.emp_code,
            "shift_date": payload.shift_date,
            "total_hours": payload.total_hours,
            "overtime_hours": payload.overtime_hours,
            **result,
        }
        for payload, result in zip(payloads, results)
    ]

@app.post("/ml/retrain", dependencies=[Depends(verify_api_key)])
def retrain_from_supervisor_feedback():
    try:
        decisions = store.fetch_supervisor_audit_decisions()
        return ai_overtime_scorer.train_supervised_from_decisions(decisions)
    except Exception as e:
        return {"status": "TRAINING_FAILED", "error": str(e), "trained": False}