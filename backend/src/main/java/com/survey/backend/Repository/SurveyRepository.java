package com.survey.backend.Repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.SurveyEntity;

import java.util.List;

public interface SurveyRepository extends JpaRepository<SurveyEntity, Integer> {
    List<SurveyEntity> findBySurveyName(String surveyName);

    List<SurveyEntity> findBySurveyBuilder_UserIdAndSurveyArchiveFalse(Integer userId);

    List<SurveyEntity> findBySurveyBuilder_UserIdAndSurveyArchiveTrue(Integer userId);

    List<SurveyEntity> findBySurveyArchiveFalse();
}
