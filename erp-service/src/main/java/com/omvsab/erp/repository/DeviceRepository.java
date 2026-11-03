package com.omvsab.erp.repository;

import com.omvsab.erp.model.Device;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface DeviceRepository extends JpaRepository<Device, Long> {
    Optional<Device> findBySn(String sn);
}