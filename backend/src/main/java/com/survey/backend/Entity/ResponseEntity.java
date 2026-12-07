package com.survey.backend.Entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;

/** 一個人填一份問卷 = 一筆。(問卷, 使用者) 唯一，所以每個人只能填一次 */
@Entity
@Table(name = "survey_response", uniqueConstraints = @UniqueConstraint(columnNames = { "response_survey",
        "response_user" }))
public class ResponseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "response_id")
    private Integer responseId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "response_survey", nullable = false)
    private SurveyEntity responseSurvey;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "response_user", nullable = false)
    private UserEntity responseUser;
    @Column(name = "response_time", nullable = false)
    private LocalDateTime responseTime;
    // 得分；不計分的問卷是 null
    @Column(name = "response_score")
    private Double responseScore;

    protected ResponseEntity() {
    }

    public ResponseEntity(SurveyEntity survey, UserEntity user) {
        this.responseSurvey = survey;
        this.responseUser = user;
    }

    @PrePersist
    void onCreate() {
        this.responseTime = LocalDateTime.now();
    }

    public Integer getResponseId() {
        return responseId;
    }

    public SurveyEntity getResponseSurvey() {
        return responseSurvey;
    }

    public UserEntity getResponseUser() {
        return responseUser;
    }

    public LocalDateTime getResponseTime() {
        return responseTime;
    }

    public Double getResponseScore() {
        return responseScore;
    }

    public void setResponseScore(Double responseScore) {
        this.responseScore = responseScore;
    }
}
