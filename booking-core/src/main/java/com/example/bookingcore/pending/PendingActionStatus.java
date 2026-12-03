package com.example.bookingcore.pending;

public enum PendingActionStatus {
    PENDING,    // waiting for a human
    APPROVED,   // executed
    REJECTED,   // human said no
    EXPIRED,    // nobody answered in time
    STALE,      // price or refund changed since the proposal
    FAILED      // approved but execution failed (e.g. card declined)
}