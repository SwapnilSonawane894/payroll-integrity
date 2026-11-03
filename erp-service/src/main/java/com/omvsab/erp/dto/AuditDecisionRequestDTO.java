package com.omvsab.erp.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class AuditDecisionRequestDTO {

    @NotBlank(message = "targetType is mandatory")
    @Pattern(regexp = "^(OVERTIME|TIMESHEET)$", message = "Must be OVERTIME or TIMESHEET")
    private String targetType;

    @NotBlank(message = "targetId is mandatory")
    private String targetId;

    @NotBlank(message = "decision is mandatory")
    @Pattern(regexp = "^(APPROVED|REJECTED)$", message = "Decision must be exactly APPROVED or REJECTED")
    private String decision;

    private String resolutionNote;

    @JsonIgnore
    private String supervisorId;

    @JsonIgnore
    private String featureVectorJson;

    public AuditDecisionRequestDTO() {}

    public String getTargetType() { return targetType; } public void setTargetType(String targetType) { this.targetType = targetType; }
    public String getTargetId() { return targetId; } public void setTargetId(String targetId) { this.targetId = targetId; }
    public String getDecision() { return decision; } public void setDecision(String decision) { this.decision = decision; }
    public String getResolutionNote() { return resolutionNote; } public void setResolutionNote(String resolutionNote) { this.resolutionNote = resolutionNote; }
    public String getSupervisorId() { return supervisorId; } public void setSupervisorId(String supervisorId) { this.supervisorId = supervisorId; }
    public String getFeatureVectorJson() { return featureVectorJson; } public void setFeatureVectorJson(String featureVectorJson) { this.featureVectorJson = featureVectorJson; }
}