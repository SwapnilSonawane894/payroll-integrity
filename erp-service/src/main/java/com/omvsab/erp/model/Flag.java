package com.omvsab.erp.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;

@Entity
@Table(name = "flag")
public class Flag {
    
    @Id
    private Integer id;

    @Column(name = "sn", length = 32)
    private String sn;

    @Column(name = "ts")
    private Double ts;

    @Column(name = "kind", length = 40)
    private String kind;

    @Column(name = "severity", length = 8)
    private String severity;

    @Column(name = "detail", columnDefinition = "TEXT")
    private String detail;

    public Flag() {}

    public Integer getId() { return id; }
    public String getSn() { return sn; }
    public Double getTs() { return ts; }
    public String getKind() { return kind; }
    public String getSeverity() { return severity; }
    public String getDetail() { return detail; }
}