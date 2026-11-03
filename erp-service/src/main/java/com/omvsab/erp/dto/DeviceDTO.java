package com.omvsab.erp.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class DeviceDTO {
    @NotBlank(message = "SN is required") @Size(max=32) private String sn;
    @NotBlank(message = "Name is required") @Size(max=100) private String name;
    @NotBlank(message = "Location is required") @Size(max=100) private String location;
    
    public String getSn() { return sn; } public void setSn(String sn) { this.sn = sn; }
    public String getName() { return name; } public void setName(String name) { this.name = name; }
    public String getLocation() { return location; } public void setLocation(String location) { this.location = location; }
}