package com.omvsab.erp.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.assertj.AssertableApplicationContext;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.util.TestPropertyValues;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;

import java.io.IOException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Loads the real application.properties and supplies the environment variables from a map
 * (OS environment and system properties are removed), so a missing or zero value is checked
 * without Docker or a database.
 */
class PayrollPropertiesStartupTest {

    @Configuration
    @EnableConfigurationProperties
    @Import(PayrollProperties.class)
    static class Cfg {}

    private static Map<String, String> validEnvironment() {
        Map<String, String> env = new LinkedHashMap<>();
        env.put("SITE_UTC_OFFSET_MIN", "330");
        env.put("STANDARD_SHIFT_HOURS", "8");
        env.put("NIGHT_SHIFT_CUTOFF_HOUR", "4");
        env.put("SHIFT_WINDOW_HOURS", "14");
        env.put("PAYROLL_ABSENCE_PAID_TYPES", "VACATION,MEDICAL,OPERATIONAL_CLOSURE");
        env.put("UI_MAX_RECENT_PUNCHES", "20");
        env.put("UI_MAX_RECENT_FLAGS", "20");
        env.put("PUNCH_MERGE_WINDOW_SECONDS", "60");
        env.put("MISSING_PUNCH_GRACE_HOURS", "2");
        env.put("AUDIT_MESSAGE_RED", "red message");
        env.put("AUDIT_MESSAGE_AMBER", "amber message");
        env.put("AUDIT_MESSAGE_GREEN", "green message");
        env.put("AUDIT_RED_TRUST_WEIGHT", "0.9");
        env.put("AUDIT_AMBER_TRUST_WEIGHT", "0.7");
        env.put("AUDIT_GREEN_TRUST_WEIGHT", "0.0");
        env.put("AUDIT_COLD_START_OVERTIME_CAP_HOURS", "5.0");
        env.put("AUDIT_COLD_START_OVERTIME_WEIGHT_PER_HOUR", "0.02");
        env.put("AUDIT_URGENCY_THRESHOLD", "0.8");
        env.put("AUDIT_ML_UNCERTAINTY_MIDPOINT_MULTIPLIER", "2.0");
        env.put("AUDIT_TIMESHEET_UNCERTAINTY", "0.5");
        env.put("FINANCE_HOURLY_RATE_INR", "500");
        env.put("FINANCE_OT_MULTIPLIER", "1.5");
        env.put("FINANCE_PT_THRESHOLD", "10000");
        env.put("FINANCE_PT_DEDUCTION", "200");
        env.put("FINANCE_PF_RATE", "0.12");
        env.put("FINANCE_ESIC_WAGE_CEILING", "21000");
        env.put("FINANCE_ESIC_RATE", "0.0075");
        env.put("FINANCE_PF_WAGE_CEILING", "15000");
        env.put("FINANCE_EMPLOYER_PF_RATE", "0.13");
        env.put("FINANCE_EMPLOYER_ESIC_RATE", "0.0325");
        env.put("FINANCE_ESIC_BASIS", "BASIC");
        env.put("FINANCE_MONTHLY_PT_DEDUCTION", "0");
        env.put("FINANCE_MONTHLY_OT_DIVISOR_DAYS", "26");
        env.put("PAYROLL_WEEKLY_OFF_DAYS", "SUNDAY");
        env.put("FULL_DAY_MIN_HOURS", "7");
        env.put("HALF_DAY_MIN_HOURS", "4");
        env.put("TRUST_WINDOW_BUFFER_S", "1800");
        env.put("DEFAULT_OPEN_SHIFT_WINDOW_HOURS", "12");
        env.put("SHUTDOWN_SLACK_S", "3600");
        env.put("IMPUTATION_PERCENTILE", "0.20");
        env.put("IMPUTATION_MIN_HISTORY_DAYS", "3");
        env.put("REPEAT_MISS_PENALTY_HOURS", "1.0");
        env.put("MIN_PUNCHES_FOR_DOMINANCE", "5");
        env.put("DOMINANCE_RATIO_THRESHOLD", "0.80");
        env.put("HEARTBEAT_LIVE_TIMEOUT_S", "120");
        env.put("MAX_COMMAND_RANGE_DAYS", "7");
        return env;
    }

    private static void run(Map<String, String> env, Consumer<AssertableApplicationContext> assertions)
            throws IOException {
        Properties fileProperties = PropertiesLoaderUtils.loadProperties(new ClassPathResource("application.properties"));
        List<String> pairs = new ArrayList<>();
        for (String key : fileProperties.stringPropertyNames()) {
            pairs.add(key + "=" + fileProperties.getProperty(key));
        }
        env.forEach((k, v) -> pairs.add(k + "=" + v));

        new ApplicationContextRunner()
                .withUserConfiguration(Cfg.class)
                .withInitializer(context -> {
                    context.getEnvironment().getPropertySources().remove("systemEnvironment");
                    context.getEnvironment().getPropertySources().remove("systemProperties");
                    TestPropertyValues.of(pairs.toArray(new String[0])).applyTo(context);
                })
                .run(assertions::accept);
    }

    @Test
    void completeEnvironmentStartsAndBindsMonthlySettings() throws IOException {
        run(validEnvironment(), context -> {
            assertThat(context).hasNotFailed();
            PayrollProperties p = context.getBean(PayrollProperties.class);
            assertThat(p.getFinance().getPfWageCeiling()).isEqualTo(15000.0);
            assertThat(p.getFinance().getEmployerPfRate()).isEqualTo(0.13);
            assertThat(p.getFinance().getEmployerEsicRate()).isEqualTo(0.0325);
            assertThat(p.getFinance().getEsicBasis()).isEqualTo("BASIC");
            assertThat(p.getFinance().getMonthlyOtDivisorDays()).isEqualTo(26.0);
            assertThat(p.getAttendance().getWeeklyOffDays()).containsExactly(DayOfWeek.SUNDAY);
            assertThat(p.getAttendance().getHolidays()).isEmpty();
            assertThat(p.getAttendance().getFullDayMinHours()).isEqualTo(7.0);
            assertThat(p.getAttendance().getHalfDayMinHours()).isEqualTo(4.0);
        });
    }

    @Test
    void everyRequiredVariableMustBePresent() throws IOException {
        for (String missing : validEnvironment().keySet()) {
            Map<String, String> env = validEnvironment();
            env.remove(missing);
            run(env, context -> assertThat(context)
                    .as("startup should fail when %s is missing", missing).hasFailed());
        }
    }

    @Test
    void holidaysMayBeEmptyOrIsoDatesButNotGarbage() throws IOException {
        Map<String, String> env = validEnvironment();
        env.put("PAYROLL_HOLIDAYS", "2026-11-11, 2026-12-25");
        run(env, context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PayrollProperties.class).getAttendance().holidayDates())
                    .containsExactlyInAnyOrder(LocalDate.of(2026, 11, 11), LocalDate.of(2026, 12, 25));
        });

        Map<String, String> empty = validEnvironment();
        empty.put("PAYROLL_HOLIDAYS", "");
        run(empty, context -> assertThat(context).hasNotFailed());

        Map<String, String> bad = validEnvironment();
        bad.put("PAYROLL_HOLIDAYS", "2026-13-45");
        run(bad, context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest(name = "{0}=0 fails startup")
    @ValueSource(strings = {
            "STANDARD_SHIFT_HOURS", "FINANCE_HOURLY_RATE_INR", "FINANCE_ESIC_WAGE_CEILING",
            "FINANCE_PF_WAGE_CEILING", "FINANCE_MONTHLY_OT_DIVISOR_DAYS",
            "FULL_DAY_MIN_HOURS", "HALF_DAY_MIN_HOURS", "SHIFT_WINDOW_HOURS"})
    void zeroFailsWhereAPositiveValueIsRequired(String variable) throws IOException {
        Map<String, String> env = validEnvironment();
        env.put(variable, "0");
        run(env, context -> assertThat(context).hasFailed());
    }

    @ParameterizedTest(name = "{0}=0 is accepted")
    @ValueSource(strings = {"FINANCE_MONTHLY_PT_DEDUCTION", "AUDIT_GREEN_TRUST_WEIGHT", "REPEAT_MISS_PENALTY_HOURS"})
    void zeroIsAcceptedWhereItIsLegitimate(String variable) throws IOException {
        Map<String, String> env = validEnvironment();
        env.put(variable, "0");
        run(env, context -> assertThat(context).hasNotFailed());
    }

    @Test
    void absencePaidTypesBindAndRejectUnknownTypes() throws IOException {
        run(validEnvironment(), context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PayrollProperties.class).getAbsence().getPaidTypes())
                    .containsExactly(com.omvsab.erp.model.enums.AbsenceType.VACATION,
                            com.omvsab.erp.model.enums.AbsenceType.MEDICAL,
                            com.omvsab.erp.model.enums.AbsenceType.OPERATIONAL_CLOSURE);
        });

        Map<String, String> withPersonal = validEnvironment();
        withPersonal.put("PAYROLL_ABSENCE_PAID_TYPES", "VACATION,PERSONAL");
        run(withPersonal, context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(PayrollProperties.class).getAbsence().getPaidTypes())
                    .containsExactly(com.omvsab.erp.model.enums.AbsenceType.VACATION,
                            com.omvsab.erp.model.enums.AbsenceType.PERSONAL);
        });

        Map<String, String> unknown = validEnvironment();
        unknown.put("PAYROLL_ABSENCE_PAID_TYPES", "VACATION,HOLIDAY");
        run(unknown, context -> assertThat(context).hasFailed());
    }

    @Test
    void esicBasisMustBeBasicOrGross() throws IOException {
        Map<String, String> env = validEnvironment();
        env.put("FINANCE_ESIC_BASIS", "NET");
        run(env, context -> assertThat(context).hasFailed());
    }

    @Test
    void halfDayMinimumMustBeBelowFullDayMinimum() throws IOException {
        Map<String, String> env = validEnvironment();
        env.put("HALF_DAY_MIN_HOURS", "7");
        run(env, context -> assertThat(context).hasFailed());
    }
}
