package com.survey.backend.Repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.survey.backend.Entity.OptionEntity;

import java.util.List;

public interface OptionRepository extends JpaRepository<OptionEntity, Integer> {
    List<OptionEntity> findByOptionBlock_BlockIdOrderByOptionOrderAsc(Integer blockId);

    int countByOptionBlock_BlockId(Integer surveyId);

    void deleteByOptionBlock_BlockId(Integer blockId);
}
