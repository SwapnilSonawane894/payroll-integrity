package com.omvsab.erp.client;

import com.omvsab.erp.dto.OvertimeScoreRequestDTO;
import com.omvsab.erp.dto.OvertimeScoreResponseDTO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Component
public class IntegrityClient {

    private static final Logger log = LoggerFactory.getLogger(IntegrityClient.class);
    private static final String SCORE_CACHE_ATTRIBUTE = IntegrityClient.class.getName() + ".overtime-score-cache";
    private final RestClient restClient;

    public IntegrityClient(
            @Value("${integrity.service.base-url}") String baseUrl,
            @Value("${integrity.service.timeout-ms}") int timeoutMs,
            @Value("${INTEGRITY_API_KEY}") String apiKey) {

        if (apiKey == null || apiKey.trim().isEmpty()) {
            throw new IllegalStateException("FATAL: INTEGRITY_API_KEY is not configured.");
        }

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofMillis(timeoutMs));
        factory.setReadTimeout(Duration.ofMillis(timeoutMs));

        this.restClient = RestClient.builder()
                .baseUrl(baseUrl)
                .defaultHeader("X-API-Key", apiKey)
                .requestFactory(factory)
                .build();
    }

    public OvertimeScoreResponseDTO scoreOvertimeAnomaly(OvertimeScoreRequestDTO request) {
        List<OvertimeScoreResponseDTO> responses = scoreOvertimeAnomalies(List.of(request));
        return responses.isEmpty() ? null : responses.get(0);
    }

    public List<OvertimeScoreResponseDTO> scoreOvertimeAnomalies(List<OvertimeScoreRequestDTO> requests) {
        if (requests == null || requests.isEmpty()) return List.of();

        Map<String, OvertimeScoreResponseDTO> requestCache = requestCache();
        Map<String, OvertimeScoreResponseDTO> cache =
                requestCache == null ? new HashMap<>() : requestCache;
        Map<String, OvertimeScoreRequestDTO> toScore = new java.util.LinkedHashMap<>();
        for (OvertimeScoreRequestDTO request : requests) {
            String key = cacheKey(request);
            if (!cache.containsKey(key) && !toScore.containsKey(key)) {
                toScore.put(key, request);
            }
        }

        if (!toScore.isEmpty()) {
            List<OvertimeScoreRequestDTO> uniqueRequests = new ArrayList<>(toScore.values());
            List<OvertimeScoreResponseDTO> scored;
            try {
                scored = restClient.post()
                        .uri("/ml/score-overtime/batch")
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(uniqueRequests)
                        .retrieve()
                        .body(new ParameterizedTypeReference<>() {});
            } catch (Exception e) {
                log.warn("Integrity batch scoring failed: {}. Falling back to rules.", e.getMessage());
                scored = null;
            }

            for (int index = 0; index < uniqueRequests.size(); index++) {
                OvertimeScoreResponseDTO response =
                        scored != null && index < scored.size() ? scored.get(index) : null;
                cache.put(cacheKey(uniqueRequests.get(index)), response);
            }
        }

        List<OvertimeScoreResponseDTO> responses = new ArrayList<>(requests.size());
        for (OvertimeScoreRequestDTO request : requests) {
            String key = cacheKey(request);
            responses.add(cache.get(key));
        }
        return responses;
    }

    @SuppressWarnings("unchecked")
    private Map<String, OvertimeScoreResponseDTO> requestCache() {
        RequestAttributes attributes = RequestContextHolder.getRequestAttributes();
        if (!(attributes instanceof ServletRequestAttributes servletAttributes)) return null;
        Object existing = servletAttributes.getRequest().getAttribute(SCORE_CACHE_ATTRIBUTE);
        if (existing instanceof Map<?, ?>) {
            return (Map<String, OvertimeScoreResponseDTO>) existing;
        }
        Map<String, OvertimeScoreResponseDTO> cache = new HashMap<>();
        servletAttributes.getRequest().setAttribute(SCORE_CACHE_ATTRIBUTE, cache);
        return cache;
    }

    private String cacheKey(OvertimeScoreRequestDTO request) {
        return List.of(
                Objects.toString(request.getSn(), ""),
                Objects.toString(request.getEmpCode(), ""),
                Objects.toString(request.getShiftDate(), ""),
                Objects.toString(request.getTotalHours(), ""),
                Objects.toString(request.getOvertimeHours(), ""),
                Objects.toString(request.getDeviceTrustState(), ""),
                Objects.toString(request.getSensorFlagsCount(), "")
        ).stream().collect(Collectors.joining("\u001f"));
    }

    public void triggerModelRetraining() {
        try {
            restClient.post().uri("/ml/retrain").retrieve().toBodilessEntity();
        } catch (Exception e) {
            log.warn("Failed to trigger ML retraining: {}", e.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getMlStatus() {
        try {
            return restClient.get().uri("/ml/status").retrieve().body(Map.class);
        } catch (Exception e) {
            return Map.of("active_learning_trained", false, "model_architecture", "UNREACHABLE");
        }
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getDeviceStatus(String sn) {
        try {
            return restClient.get().uri("/device/status/" + sn).retrieve().body(Map.class);
        } catch (Exception e) {
            return Map.of("live", false);
        }
    }
}