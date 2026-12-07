package com.survey.backend.Entity;

import jakarta.persistence.*;

/**
 * 一筆作答內容。
 * 選擇題：每個勾選的選項一列（answer_option 有值）
 * 問答題：一列（answer_text 有值）
 */
@Entity
@Table(name = "answer")
public class AnswerEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "answer_id")
    private Integer answerId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "answer_response", nullable = false)
    private ResponseEntity answerResponse;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "answer_block", nullable = false)
    private BlockEntity answerBlock;
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "answer_option")
    private OptionEntity answerOption;
    @Column(name = "answer_text", length = 500)
    private String answerText;

    protected AnswerEntity() {
    }

    public AnswerEntity(ResponseEntity response, BlockEntity block, OptionEntity option, String text) {
        this.answerResponse = response;
        this.answerBlock = block;
        this.answerOption = option;
        this.answerText = text;
    }

    public Integer getAnswerId() {
        return answerId;
    }

    public ResponseEntity getAnswerResponse() {
        return answerResponse;
    }

    public BlockEntity getAnswerBlock() {
        return answerBlock;
    }

    public OptionEntity getAnswerOption() {
        return answerOption;
    }

    public String getAnswerText() {
        return answerText;
    }
}
