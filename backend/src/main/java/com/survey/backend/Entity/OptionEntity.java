package com.survey.backend.Entity;

import jakarta.persistence.*;

@Entity
@Table(name = "options")
public class OptionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "option_id", nullable = false, updatable = true)
    private Integer optionId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "option_block", nullable = false)
    private BlockEntity optionBlock;
    @Column(name = "option_text", nullable = false, length = 50)
    private String optionText;
    @Column(name = "option_order")
    private Integer optionOrder;
    // 是否為正確答案（計分問卷用）。舊資料是 null，視為 false
    @Column(name = "option_answer")
    private Boolean optionAnswer;

    public Integer getOptionId() {
        return optionId;
    }

    public void setOptionText(String optionText) {
        this.optionText = optionText;
    }

    public void setOptionOrder(Integer optionOrder) {
        this.optionOrder = optionOrder;
    }

    public BlockEntity getOptionBlock() {
        return optionBlock;
    }

    public String getOptionText() {
        return optionText;
    }

    public Integer getOptionOrder() {
        return optionOrder;
    }

    public boolean isOptionAnswer() {
        return Boolean.TRUE.equals(optionAnswer);
    }

    public void setOptionAnswer(boolean optionAnswer) {
        this.optionAnswer = optionAnswer;
    }

    protected OptionEntity() {
    }

    public OptionEntity(BlockEntity block, int order,
            String text, boolean answer) {
        this.optionBlock = block;
        this.optionOrder = order;
        this.optionText = text;
        this.optionAnswer = answer;
    }
}
