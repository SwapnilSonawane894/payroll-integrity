package com.omvsab.erp.service;

import com.omvsab.erp.service.MonthlySalaryCalculator.Profile;
import com.omvsab.erp.service.MonthlySalaryCalculator.Rates;
import com.omvsab.erp.service.MonthlySalaryCalculator.Result;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

/**
 * Replays the owner-provided salary structure sheet through MonthlySalaryCalculator with a
 * full-month fraction of 1. The sheet is not part of the repository by default.
 */
class MonthlySalaryStructureCsvTest {

    private static final String RESOURCE = "payroll_salary_structures.csv";
    private static final String EXPECTED_HEADER =
            "SR.NO,SALARY In Hand,Basic,HRA,Special Allow.,Gross,PF 12%,ESIC 0.75%,Total Deduction,In Hand,PF 13%,ESIC 3.25%";

    private static final Rates RATES = new Rates(0.12, 0.13, 15000, 0.0075, 0.0325, 21000, "BASIC",
            10000, 0, 1.5, 26, 8.0);

    record Row(String sr, double salaryInHand, double basic, double hra, double special, double gross,
               double pf, double esic, double totalDeduction, double inHand,
               double employerPf, double employerEsic) {}

    static List<Row> loadRows() throws IOException {
        InputStream in = MonthlySalaryStructureCsvTest.class.getClassLoader().getResourceAsStream(RESOURCE);
        if (in == null) {
            throw new IllegalStateException("Missing test resource '" + RESOURCE + "'. Place the owner-provided "
                    + "salary sheet at erp-service/src/test/resources/" + RESOURCE + " (expected header: "
                    + EXPECTED_HEADER + ").");
        }
        List<Row> rows = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            String header = reader.readLine();
            if (header == null) {
                throw new IllegalStateException("'" + RESOURCE + "' is empty.");
            }
            header = header.replace("\uFEFF", "").trim();
            if (!header.equals(EXPECTED_HEADER)) {
                throw new IllegalStateException("Unexpected header in '" + RESOURCE + "'. Expected: "
                        + EXPECTED_HEADER + " but found: " + header);
            }
            String line;
            int lineNumber = 1;
            while ((line = reader.readLine()) != null) {
                lineNumber++;
                if (line.isBlank()) continue;
                List<String> cells = splitCsv(line);
                if (cells.size() != 12) {
                    throw new IllegalStateException(RESOURCE + " line " + lineNumber + ": expected 12 columns, got "
                            + cells.size() + ": " + line);
                }
                rows.add(new Row(cells.get(0),
                        num(cells.get(1), lineNumber), num(cells.get(2), lineNumber), num(cells.get(3), lineNumber),
                        num(cells.get(4), lineNumber), num(cells.get(5), lineNumber), num(cells.get(6), lineNumber),
                        num(cells.get(7), lineNumber), num(cells.get(8), lineNumber), num(cells.get(9), lineNumber),
                        num(cells.get(10), lineNumber), num(cells.get(11), lineNumber)));
            }
        }
        return rows;
    }

    private static List<String> splitCsv(String line) {
        List<String> cells = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        boolean quoted = false;
        for (char c : line.toCharArray()) {
            if (c == '"') {
                quoted = !quoted;
            } else if (c == ',' && !quoted) {
                cells.add(current.toString().trim());
                current.setLength(0);
            } else {
                current.append(c);
            }
        }
        cells.add(current.toString().trim());
        return cells;
    }

    private static double num(String cell, int lineNumber) {
        String cleaned = cell.replace(",", "").trim();
        if (cleaned.isEmpty()) {
            throw new IllegalStateException(RESOURCE + " line " + lineNumber + ": empty numeric cell.");
        }
        return Double.parseDouble(cleaned);
    }

    static Stream<Arguments> rows() throws IOException {
        return loadRows().stream().map(row -> Arguments.of(row.sr(), row));
    }

    @Test
    void sheetIsPresentAndHasRows() throws IOException {
        assertFalse(loadRows().isEmpty(), RESOURCE + " has no data rows.");
    }

    @ParameterizedTest(name = "SR.NO {0}")
    @MethodSource("rows")
    void calculatorReproducesTheSheetAtFullMonth(String sr, Row row) {
        Result r = MonthlySalaryCalculator.compute(
                new Profile(row.basic(), row.hra(), row.special(), true, true),
                RATES, BigDecimal.ONE, 0);
        String id = "SR.NO " + sr;

        assertEquals(row.gross(), r.gross(), 0.0001, id + " gross");
        assertEquals(row.pf(), r.pf(), 0.0001, id + " PF 12%");
        assertEquals(row.esic(), r.esic(), 0.0001, id + " ESIC 0.75%");
        assertEquals(row.totalDeduction(), r.pf() + r.esic() + r.professionalTax(), 0.0001, id + " total deduction");
        assertEquals(row.inHand(), r.net(), 0.0001, id + " in hand");
        assertEquals(row.salaryInHand(), r.net(), 0.0001, id + " salary in hand");
        assertEquals(row.employerPf(), r.employerPf(), 0.0001, id + " PF 13%");
        if (row.esic() > 0) {
            assertEquals(row.employerEsic(), r.employerEsic(), 0.0001, id + " ESIC 3.25%");
        }
    }

    @Test
    void reportsSheetRowsWithEmployerEsicButNoEmployeeEsic() throws IOException {
        List<Row> rows = loadRows();
        long inconsistent = rows.stream().filter(r -> r.employerEsic() > 0 && r.esic() == 0).count();
        System.out.println("SHEET_INCONSISTENCY rows with employer ESIC > 0 but employee ESIC = 0: "
                + inconsistent + " of " + rows.size() + " (accountant to confirm)");
    }
}
