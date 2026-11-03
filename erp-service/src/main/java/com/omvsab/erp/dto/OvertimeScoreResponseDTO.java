package com.omvsab.erp.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Map;

@JsonIgnoreProperties(ignoreUnknown = true)
public class OvertimeScoreResponseDTO {
    @JsonProperty("anomaly_score")
    private Double anomalyScore;

    @JsonProperty("is_anomaly")
    private Boolean isAnomaly;

    @JsonProperty("baseline_model")
    private String baselineModel;

    @JsonProperty("contamination_threshold")
    private Double contaminationThreshold;

    @JsonProperty("explainability")
    private Map<String, Object> explainability;

    public OvertimeScoreResponseDTO() {}

    public Double getAnomalyScore() { return anomalyScore; }
    public void setAnomalyScore(Double anomalyScore) { this.anomalyScore = anomalyScore; }
    public Boolean getIsAnomaly() { return isAnomaly; }
    public void setIsAnomaly(Boolean isAnomaly) { this.isAnomaly = isAnomaly; }
    public String getBaselineModel() { return baselineModel; }
    public void setBaselineModel(String baselineModel) { this.baselineModel = baselineModel; }
    public Double getContaminationThreshold() { return contaminationThreshold; }
    public void setContaminationThreshold(Double contaminationThreshold) { this.contaminationThreshold = contaminationThreshold; }
    public Map<String, Object> getExplainability() { return explainability; }
    public void setExplainability(Map<String, Object> explainability) { this.explainability = explainability; }
}