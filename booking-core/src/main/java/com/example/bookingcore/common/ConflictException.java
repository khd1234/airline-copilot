package com.example.bookingcore.common;

public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}