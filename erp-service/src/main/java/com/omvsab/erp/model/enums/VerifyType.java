package com.omvsab.erp.model.enums;

public enum VerifyType {
    PASSWORD(0),
    FINGERPRINT(1),
    CARD(2);

    private final int code;

    VerifyType(int code) {
        this.code = code;
    }

    public int getCode() {
        return code;
    }

    public static boolean isBiometricFingerprint(Integer code) {
        return code != null && code == FINGERPRINT.getCode();
    }
}