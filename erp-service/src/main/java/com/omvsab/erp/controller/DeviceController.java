package com.omvsab.erp.controller;

import com.omvsab.erp.dto.DeviceDTO;
import com.omvsab.erp.model.Device;
import com.omvsab.erp.repository.DeviceRepository;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/devices")
public class DeviceController {
    private final DeviceRepository deviceRepository;
    public DeviceController(DeviceRepository deviceRepository) { this.deviceRepository = deviceRepository; }

    @GetMapping
    public List<Device> getAllDevices() { return deviceRepository.findAll(); }

    @PostMapping
    public Device createDevice(@Valid @RequestBody DeviceDTO dto) {
        return deviceRepository.findBySn(dto.getSn())
                .map(existing -> {
                    existing.setName(dto.getName());
                    existing.setLocation(dto.getLocation());
                    return deviceRepository.save(existing);
                })
                .orElseGet(() -> {
                    Device d = new Device();
                    d.setSn(dto.getSn());
                    d.setName(dto.getName());
                    d.setLocation(dto.getLocation());
                    return deviceRepository.save(d);
                });
    }
}