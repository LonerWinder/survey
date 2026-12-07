package com.survey.backend.Entity;

import java.time.LocalDateTime;

import jakarta.persistence.*;

@Entity
@Table(name = "survey")
public class SurveyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "survey_id", nullable = false, updatable = true)
    private Integer surveyId;
    @Column(name = "survey_name", nullable = false, length = 50)
    private String surveyName;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "survey_builder", nullable = false)
    private UserEntity surveyBuilder;
    @Column(name = "survey_start", nullable = false)
    private LocalDateTime surveyStart;
    @Column(name = "survey_end", nullable = false)
    private LocalDateTime surveyEnd;
    @Column(name = "survey_point", nullable = false)
    private boolean surveyPoint;
    @Column(name = "survey_archive", nullable = false)
    private boolean surveyArchive;
    @Column(name = "survey_icon", nullable = false)
    private int surveyIcon;

    protected SurveyEntity() {
    }

    public SurveyEntity(String surveyName, UserEntity surveyBuilder,
            LocalDateTime surveyStart, LocalDateTime surveyEnd,
            boolean surveyPoint, int surveyIcon, boolean surveyArchive) {
        this.surveyName = surveyName;
        this.surveyBuilder = surveyBuilder;
        this.surveyStart = surveyStart;
        this.surveyEnd = surveyEnd;
        this.surveyPoint = surveyPoint;
        this.surveyIcon = surveyIcon;
        this.surveyArchive = surveyArchive;
    }

    public boolean isSurveyArchive() {
        return surveyArchive;
    }

    public void setSurveyArchive(boolean surveyArchive) {
        this.surveyArchive = surveyArchive;
    }

    public Integer getSurveyId() {
        return surveyId;
    }

    public String getSurveyName() {
        return surveyName;
    }

    public UserEntity getSurveyBuilder() {
        return surveyBuilder;
    }

    public LocalDateTime getSurveyStart() {
        return surveyStart;
    }

    public LocalDateTime getSurveyEnd() {
        return surveyEnd;
    }

    public boolean isSurveyPoint() {
        return surveyPoint;
    }

    public int getSurveyIcon() {
        return surveyIcon;
    }

    public void setSurveyName(String surveyName) {
        this.surveyName = surveyName;
    }

    public void setSurveyStart(LocalDateTime surveyStart) {
        this.surveyStart = surveyStart;
    }

    public void setSurveyEnd(LocalDateTime surveyEnd) {
        this.surveyEnd = surveyEnd;
    }

    public void setSurveyPoint(boolean surveyPoint) {
        this.surveyPoint = surveyPoint;
    }

    public void setSurveyIcon(int surveyIcon) {
        this.surveyIcon = surveyIcon;
    }
}
