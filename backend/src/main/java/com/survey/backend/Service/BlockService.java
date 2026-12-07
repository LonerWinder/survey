package com.survey.backend.Service;

import java.time.LocalDateTime;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.HashSet;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;

import com.survey.backend.Entity.BlockEntity;
import com.survey.backend.Entity.OptionEntity;
import com.survey.backend.Entity.SurveyEntity;
import com.survey.backend.Repository.AnswerRepository;
import com.survey.backend.Repository.BlockRepository;
import com.survey.backend.Repository.OptionRepository;
import com.survey.backend.Repository.SurveyRepository;

@Service
public class BlockService {
    private final SurveyRepository surveyRepository;
    private final BlockRepository blockRepository;
    private final OptionRepository optionRepository;
    private final AnswerRepository answerRepository;

    public BlockService(SurveyRepository surveyRepository, BlockRepository blockRepository,
            OptionRepository optionRepository, AnswerRepository answerRepository) {
        this.surveyRepository = surveyRepository;
        this.blockRepository = blockRepository;
        this.optionRepository = optionRepository;
        this.answerRepository = answerRepository;
    }

    private static final Set<String> VALID_TYPES = Set.of("SINGLE", "MULTIPLE", "ESSAY", "TEXT"); // TEXT：說明欄，不需要作答
    private static final Set<String> CHOICE_TYPES = Set.of("SINGLE", "MULTIPLE");

    private void validate(String type, String title, Integer point) {
        if (type == null || !VALID_TYPES.contains(type))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "錯誤的問題類型：" + type);
        if (point == null || point < 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "分數不能小於 0：" + point);
        if (title == null || title.isBlank() || title.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "標題需為 1~50 字");
    }

    /** 說明欄一律非必填；沒傳 required 時視為必填 */
    private static boolean normalizeRequired(String type, Boolean required) {
        if ("TEXT".equals(type))
            return false;
        return required == null || required;
    }

    /** 只有「必填的選擇題」可以計分，其他一律 0 分 */
    private static int normalizePoint(String type, boolean required, Integer point) {
        return (required && CHOICE_TYPES.contains(type)) ? point : 0;
    }

    // 找題目 + 確認屬於該問卷 + 確認是本人
    private BlockEntity findOwnedBlock(Integer userId, Integer surveyId, Integer blockId) {
        BlockEntity block = blockRepository.findById(blockId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "題目不存在"));
        if (!block.getBlockSurvey().getSurveyId().equals(surveyId))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "題目不屬於此問卷");
        if (!block.getBlockSurvey().getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能修改自己的問卷");
        return block;
    }

    @Transactional
    public BlockEntity create(Integer userId, Integer surveyId, String type, String title, String subtitle,
            Integer point, Boolean required) {
        validate(type, title, point);
        boolean req = normalizeRequired(type, required);

        SurveyEntity survey = surveyRepository.findById(surveyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "表單不存在"));

        if (!survey.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能修改自己的問卷");

        int order = blockRepository.countByBlockSurvey_SurveyId(surveyId);

        return blockRepository.save(new BlockEntity(survey, order, type, title, subtitle,
                normalizePoint(type, req, point), req));
    }

    /**
     * 確認這個人現在能不能看這份問卷的題目和選項。
     * 建立者隨時都能看；其他人只有在問卷「進行中」（已開始、未結束、未封存）才能看，避免提早看到題目。
     */
    public static void assertReadable(Integer userId, SurveyEntity survey) {
        if (survey.getSurveyBuilder().getUserId().equals(userId))
            return;
        LocalDateTime now = LocalDateTime.now();
        if (survey.isSurveyArchive()
                || now.isBefore(survey.getSurveyStart())
                || now.isAfter(survey.getSurveyEnd()))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "問卷目前不開放填寫，無法查看題目");
    }

    /** GET 題目列表：給前端用，會檢查能不能看 */
    @Transactional(readOnly = true)
    public List<BlockEntity> findReadable(Integer userId, Integer surveyId) {
        SurveyEntity survey = surveyRepository.findById(surveyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "表單不存在"));
        assertReadable(userId, survey);
        return findBySurvey(surveyId);
    }

    public List<BlockEntity> findBySurvey(Integer surveyId) {
        return blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
    }

    @Transactional
    public BlockEntity update(Integer userId, Integer surveyId, Integer blockId,
            String type, String title, String subtitle, Integer point, Boolean required) {
        validate(type, title, point);
        boolean req = normalizeRequired(type, required);

        BlockEntity block = findOwnedBlock(userId, surveyId, blockId);

        // 從選擇題改成其他題型時，舊的選項（以及引用它們的作答）一起刪掉
        if (CHOICE_TYPES.contains(block.getBlockType()) && !CHOICE_TYPES.contains(type)) {
            deleteOptionsOf(blockId);
        }

        block.setBlockTitle(title);
        block.setBlockSubTitle(subtitle);
        block.setBlockType(type);
        block.setBlockRequired(req);
        block.setBlockPoint(normalizePoint(type, req, point));
        return block;
    }

    private void deleteOptionsOf(Integer blockId) {
        for (OptionEntity o : optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(blockId)) {
            answerRepository.deleteByAnswerOption_OptionId(o.getOptionId());
        }
        optionRepository.deleteByOptionBlock_BlockId(blockId);
    }

    @Transactional
    public void delete(Integer userId, Integer surveyId, Integer blockId) {
        BlockEntity block = findOwnedBlock(userId, surveyId, blockId);

        // 1. 先刪引用這題的作答，再刪選項（外鍵）
        answerRepository.deleteByAnswerBlock_BlockId(blockId);
        optionRepository.deleteByOptionBlock_BlockId(blockId);
        // 2. 再刪題目
        blockRepository.delete(block);
        blockRepository.flush();

        // 3. 重新排 order，讓剩下的題目維持 0,1,2... 連續
        List<BlockEntity> rest = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
        for (int i = 0; i < rest.size(); i++) {
            rest.get(i).setBlockOrder(i);
        }
    }

    @Transactional
    public List<BlockEntity> reorder(Integer userId, Integer surveyId, List<Integer> ids) {
        SurveyEntity survey = surveyRepository.findById(surveyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "表單不存在"));
        if (!survey.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能修改自己的問卷");

        List<BlockEntity> blocks = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);

        // 送來的 id 必須剛好是這份問卷的全部題目，不能多、不能少、不能混入別份問卷的題目
        Set<Integer> existing = blocks.stream().map(BlockEntity::getBlockId).collect(Collectors.toSet());
        if (ids == null || ids.size() != existing.size() || !existing.equals(new HashSet<>(ids)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "題目清單不一致，請重新整理");

        Map<Integer, BlockEntity> byId = blocks.stream()
                .collect(Collectors.toMap(BlockEntity::getBlockId, b -> b));
        for (int i = 0; i < ids.size(); i++) {
            byId.get(ids.get(i)).setBlockOrder(i); // 陣列位置 = 新順序
        }
        return findBySurvey(surveyId); // @Transactional 結束時自動存回，不用 save()
    }
}
