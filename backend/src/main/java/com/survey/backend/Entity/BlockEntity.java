package com.survey.backend.Entity;

import jakarta.persistence.*;

@Entity
@Table(name = "block")
public class BlockEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "block_id", nullable = false, updatable = true)
    private Integer blockId;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "block_survey", nullable = false)
    private SurveyEntity blockSurvey;
    @Column(name = "block_title", nullable = false, length = 50)
    private String blockTitle;
    @Column(name = "block_type", nullable = false, length = 20)
    private String blockType;
    @Column(name = "block_subtitle", length = 200)
    private String blockSubTitle;
    @Column(name = "block_order")
    private Integer blockOrder;
    @Column(name = "block_point")
    private Integer blockPoint;
    // 是否必填。用 Boolean 而不是 boolean：ddl-auto=update 新增這個欄位時，舊資料會是 null
    @Column(name = "block_required")
    private Boolean blockRequired;

    protected BlockEntity() {
    }

    public Integer getBlockOrder() {
        return blockOrder;
    }

    public Integer getBlockPoint() {
        return blockPoint;
    }

    public void setBlockPoint(Integer blockPoint) {
        this.blockPoint = blockPoint;
    }

    public void setBlockOrder(Integer blockOrder) {
        this.blockOrder = blockOrder;
    }

    public Integer getBlockId() {
        return blockId;
    }

    public String getBlockTitle() {
        return blockTitle;
    }

    public String getBlockType() {
        return blockType;
    }

    public String getBlockSubTitle() {
        return blockSubTitle;
    }

    public SurveyEntity getBlockSurvey() {
        return blockSurvey;
    }

    /** 舊資料（加欄位之前建立的題目）沒有值，視為必填 */
    public boolean isBlockRequired() {
        return blockRequired == null || blockRequired;
    }

    public void setBlockRequired(boolean blockRequired) {
        this.blockRequired = blockRequired;
    }

    public void setBlockTitle(String blockTitle) {
        this.blockTitle = blockTitle;
    }

    public void setBlockType(String blockType) {
        this.blockType = blockType;
    }

    public void setBlockSubTitle(String blockSubTitle) {
        this.blockSubTitle = blockSubTitle;
    }

    public BlockEntity(SurveyEntity survey, int order, String type,
            String title, String subtitle, Integer point, boolean required) {
        this.blockSurvey = survey;
        this.blockOrder = order;
        this.blockType = type;
        this.blockTitle = title;
        this.blockSubTitle = subtitle;
        this.blockPoint = point;
        this.blockRequired = required;
    }
}
