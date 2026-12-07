package com.survey.backend.Repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.BlockEntity;

import java.util.List;

public interface BlockRepository extends JpaRepository<BlockEntity, Integer> {
    List<BlockEntity> findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(Integer surveyId);

    int countByBlockSurvey_SurveyId(Integer surveyId);
}
