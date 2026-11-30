package com.example.bookingcore.farerule;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "fare_rules")
public class FareRule {

    @Id
    private String fareType;   // SAVER or FLEX

    private String changes;
    private String cancellation;   // text for customers and the agent, built from the numbers below
    private String baggage;
    private int cancellationFeeInr;
    private int noRefundWithinHours;

    protected FareRule() {}

    public FareRule(String fareType, String changes, int cancellationFeeInr,
                    int noRefundWithinHours, String baggage) {
        this.fareType = fareType;
        this.changes = changes;
        this.cancellationFeeInr = cancellationFeeInr;
        this.noRefundWithinHours = noRefundWithinHours;
        this.baggage = baggage;
        // One source of truth: the text is generated from the numbers we calculate with,
        // so the words the agent reads can never disagree with the refunds we pay.
        this.cancellation = "Refund minus INR " + cancellationFeeInr
                + " fee. No refund within " + noRefundWithinHours + "h of departure.";
    }

    public String getFareType() { return fareType; }
    public String getChanges() { return changes; }
    public String getCancellation() { return cancellation; }
    public String getBaggage() { return baggage; }
    public int getCancellationFeeInr() { return cancellationFeeInr; }
    public int getNoRefundWithinHours() { return noRefundWithinHours; }
}