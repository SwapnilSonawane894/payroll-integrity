package com.omvsab.erp.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.stream.Collectors;

@RestControllerAdvice
public class ApiExceptionHandler {
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);
    public record Err(String code, String message, List<String> details) {}

    private static ResponseEntity<Err> out(HttpStatusCode sc, String msg, List<String> details) {
        HttpStatus hs = HttpStatus.resolve(sc.value());
        String code = hs != null ? hs.name() : "ERROR";
        String m = msg != null ? msg : (hs != null ? hs.getReasonPhrase() : "Error");
        return ResponseEntity.status(sc).body(new Err(code, m, details));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Err> other(Exception e) throws Exception {
        if (e instanceof AccessDeniedException || e instanceof AuthenticationException) throw e;

        // Order matters: these three all implement ErrorResponse, most specific first.
        if (e instanceof MethodArgumentNotValidException ex) {
            List<String> d = ex.getBindingResult().getFieldErrors().stream()
                    .map(f -> f.getField() + ": " + f.getDefaultMessage()).collect(Collectors.toList());
            return ResponseEntity.badRequest().body(new Err("VALIDATION_FAILED", "Invalid request body", d));
        }
        if (e instanceof ResponseStatusException ex) return out(ex.getStatusCode(), ex.getReason(), List.of());
        if (e instanceof ErrorResponse er) return out(er.getStatusCode(), null, List.of());

        if (e instanceof HttpMessageNotReadableException || e instanceof MethodArgumentTypeMismatchException)
            return ResponseEntity.badRequest().body(new Err("BAD_REQUEST", "Malformed JSON or parameter type mismatch", List.of()));
        if (e instanceof IllegalArgumentException)
            return ResponseEntity.badRequest().body(new Err("BAD_REQUEST", e.getMessage() != null ? e.getMessage() : "Invalid input", List.of()));
        if (e instanceof DateTimeParseException)
            return ResponseEntity.badRequest().body(new Err("BAD_REQUEST", "Invalid date", List.of()));
        if (e instanceof DataIntegrityViolationException)
            return ResponseEntity.status(409).body(new Err("CONFLICT", "Request conflicts with existing data", List.of()));
        if (e instanceof IllegalStateException)
            return ResponseEntity.status(409).body(new Err("CONFLICT", e.getMessage() != null ? e.getMessage() : "Conflicts with current state", List.of()));

        log.error("Unhandled exception", e);
        return ResponseEntity.status(500).body(new Err("INTERNAL", "Unexpected server error", List.of()));
    }
}