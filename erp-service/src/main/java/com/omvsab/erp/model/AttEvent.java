package com.omvsab.erp.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.time.LocalDateTime;

@Entity
@Table(name = "att_event")
public class AttEvent {

    @Id
    private Integer id;

    @Column(name = "sn", length = 32)
    private String sn;

    @Column(name = "pin", length = 24)
    private String pin;

    @Column(name = "dev_time")
    private LocalDateTime devTime;

    @Column(name = "status")
    private Integer status;

    @Column(name = "verify")
    private Integer verify;

    @Column(name = "recv_ts")
    private Double recvTs;

    @Column(name = "corr_time")
    private Double corrTime;

    @Column(name = "channel", length = 8)
    private String channel;

    @Column(name = "idem", length = 64)
    private String idem;

    public AttEvent() {}

    public Integer getId() { return id; }
    public String getSn() { return sn; }
    public String getPin() { return pin; }
    public LocalDateTime getDevTime() { return devTime; }
    public Integer getStatus() { return status; }
    public Integer getVerify() { return verify; }
    public Double getRecvTs() { return recvTs; }
    public Double getCorrTime() { return corrTime; }
    public String getChannel() { return channel; }
    public String getIdem() { return idem; }
}