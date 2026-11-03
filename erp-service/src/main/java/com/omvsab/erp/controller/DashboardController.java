package com.omvsab.erp.controller;

import com.omvsab.erp.config.PayrollProperties;
import com.omvsab.erp.dto.PunchDTO;
import com.omvsab.erp.model.AttEvent;
import com.omvsab.erp.model.Device;
import com.omvsab.erp.model.Employee;
import com.omvsab.erp.model.Flag;
import com.omvsab.erp.repository.AttEventRepository;
import com.omvsab.erp.repository.DeviceRepository;
import com.omvsab.erp.repository.EmployeeRepository;
import com.omvsab.erp.repository.FlagRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final FlagRepository flagRepository;
    private final AttEventRepository attEventRepository;
    private final DeviceRepository deviceRepository;
    private final EmployeeRepository employeeRepository;
    private final PayrollProperties payrollProperties;

    public DashboardController(FlagRepository flagRepository,
                               AttEventRepository attEventRepository,
                               DeviceRepository deviceRepository,
                               EmployeeRepository employeeRepository,
                               PayrollProperties payrollProperties) {
        this.flagRepository = flagRepository;
        this.attEventRepository = attEventRepository;
        this.deviceRepository = deviceRepository;
        this.employeeRepository = employeeRepository;
        this.payrollProperties = payrollProperties;
    }

    @GetMapping("/{sn}")
    public Map<String, Object> getDashboardData(@PathVariable String sn) {
        Map<String, Object> response = new HashMap<>();

        Device device = deviceRepository.findBySn(sn).orElse(null);
        response.put("sn", sn);
        response.put("device_name", device != null ? device.getName() : "Unknown Device");
        response.put("device_location", device != null ? device.getLocation() : "Unknown Location");

        List<Flag> flags = flagRepository.findBySnOrderByTsDesc(sn);
        List<AttEvent> events = attEventRepository.findBySnOrderByDevTimeDesc(sn);

        response.put("total_punches", events.size());
        response.put("total_flags", flags.size());

        int maxFlags = payrollProperties.getUi().getMaxRecentFlags();
        int maxPunches = payrollProperties.getUi().getMaxRecentPunches();

        response.put("recent_flags", flags.size() > maxFlags ? flags.subList(0, maxFlags) : flags);

        Map<String, String> empMap = employeeRepository.findAll().stream()
                .collect(Collectors.toMap(Employee::getEmpCode, Employee::getFullName, (a, b) -> a));

        List<PunchDTO> recentPunches = events.stream()
                .limit(maxPunches)
                .map(e -> {
                    PunchDTO dto = new PunchDTO();
                    dto.setEmpCode(e.getPin());
                    dto.setEmpName(empMap.getOrDefault(e.getPin(), "Unknown User"));
                    dto.setDevTime(e.getDevTime());
                    dto.setStatus(e.getStatus());
                    dto.setChannel(e.getChannel());
                    return dto;
                })
                .collect(Collectors.toList());

        response.put("recent_punches", recentPunches);

        return response;
    }
}