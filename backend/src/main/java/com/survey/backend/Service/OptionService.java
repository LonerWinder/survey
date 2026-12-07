package com.survey.backend.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.Comparator;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.survey.backend.Entity.BlockEntity;
import com.survey.backend.Entity.OptionEntity;
import com.survey.backend.Repository.AnswerRepository;
import com.survey.backend.Repository.BlockRepository;
import com.survey.backend.Repository.OptionRepository;

@Service
public class OptionService {
    private final OptionRepository optionRepository;
    private final BlockRepository blockRepository;
    private final AnswerRepository answerRepository;

    public OptionService(OptionRepository optionRepository, BlockRepository blockRepository,
            AnswerRepository answerRepository) {
        this.optionRepository = optionRepository;
        this.blockRepository = blockRepository;
        this.answerRepository = answerRepository;
    }

    private static final Set<String> CHOICE_TYPES = Set.of("SINGLE", "MULTIPLE");

    private BlockEntity findOwnedBlock(Integer userId, Integer surveyId, Integer blockId) {
        BlockEntity block = findBlockInSurvey(surveyId, blockId);
        if (!block.getBlockSurvey().getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能修改自己的問卷");
        if (!CHOICE_TYPES.contains(block.getBlockType()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "只有選擇題可以有選項");
        return block;
    }

    private OptionEntity findOwnedOption(Integer userId, Integer surveyId, Integer blockId, Integer optionId) {
        findOwnedBlock(userId, surveyId, blockId);
        OptionEntity option = optionRepository.findById(optionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "選項不存在"));
        if (!option.getOptionBlock().getBlockId().equals(blockId))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "選項不存在");
        return option;
    }

    private static void validateText(String text) {
        if (text == null || text.isBlank() || text.length() > 50)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "選項需為 1~50 字");
    }

    private BlockEntity findBlockInSurvey(Integer surveyId, Integer blockId) {
        BlockEntity block = blockRepository.findById(blockId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "題目不存在"));
        if (!block.getBlockSurvey().getSurveyId().equals(surveyId))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "題目不存在");
        return block;
    }

    /** 單選題只能有一個正確答案：把 keep 以外的選項都設成不是正確答案 */
    private void clearOtherAnswers(BlockEntity block, OptionEntity keep) {
        if (!"SINGLE".equals(block.getBlockType()))
            return;
        for (OptionEntity o : optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(block.getBlockId())) {
            if (!o.getOptionId().equals(keep.getOptionId())) {
                o.setOptionAnswer(false);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<OptionEntity> findByBlock(Integer userId, Integer surveyId, Integer blockId) {
        BlockEntity block = findBlockInSurvey(surveyId, blockId);
        BlockService.assertReadable(userId, block.getBlockSurvey()); // 非建立者只有進行中才能看
        return optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(blockId);
    }

    /** 是不是這份問卷的擁有者。只有擁有者看得到正確答案，填答者看不到 */
    @Transactional(readOnly = true)
    public boolean isOwner(Integer userId, Integer surveyId, Integer blockId) {
        BlockEntity block = findBlockInSurvey(surveyId, blockId);
        return userId != null && block.getBlockSurvey().getSurveyBuilder().getUserId().equals(userId);
    }

    @Transactional
    public OptionEntity create(Integer userId, Integer surveyId, Integer blockId, String text, Boolean answer) {
        validateText(text);
        BlockEntity block = findOwnedBlock(userId, surveyId, blockId); // 擁有者 + 所屬問卷 + 選擇題

        int order = optionRepository.countByOptionBlock_BlockId(blockId);
        OptionEntity option = optionRepository.save(
                new OptionEntity(block, order, text.trim(), Boolean.TRUE.equals(answer)));
        if (option.isOptionAnswer())
            clearOtherAnswers(block, option);
        return option;
    }

    @Transactional
    public OptionEntity update(Integer userId, Integer surveyId, Integer blockId, Integer optionId, String text,
            Boolean answer) {
        validateText(text);
        OptionEntity option = findOwnedOption(userId, surveyId, blockId, optionId);
        option.setOptionText(text.trim());
        if (answer != null) { // 沒傳就維持原本的值
            option.setOptionAnswer(answer);
            if (answer)
                clearOtherAnswers(option.getOptionBlock(), option);
        }
        return option; // @Transactional 結束時自動存回
    }

    @Transactional
    public void delete(Integer userId, Integer surveyId, Integer blockId, Integer optionId) {
        OptionEntity option = findOwnedOption(userId, surveyId, blockId, optionId);

        answerRepository.deleteByAnswerOption_OptionId(optionId); // 先刪引用這個選項的作答（外鍵）
        optionRepository.delete(option);
        optionRepository.flush();

        // 重新排 order，讓剩下的選項維持 0,1,2... 連續
        List<OptionEntity> rest = optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(blockId);
        for (int i = 0; i < rest.size(); i++) {
            rest.get(i).setOptionOrder(i);
        }
    }

    @Transactional
    public List<OptionEntity> reorder(Integer userId, Integer surveyId, Integer blockId, List<Integer> ids) {
        findOwnedBlock(userId, surveyId, blockId); // 題目屬於問卷 + 本人 + 選擇題

        List<OptionEntity> options = optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(blockId);

        // 送來的 id 必須剛好是這題的全部選項，不能多、不能少、不能重複、不能混入別題的選項
        Set<Integer> existing = options.stream().map(OptionEntity::getOptionId).collect(Collectors.toSet());
        if (ids == null || ids.size() != existing.size() || !existing.equals(new HashSet<>(ids)))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "選項清單不一致，請重新整理");

        Map<Integer, OptionEntity> byId = options.stream()
                .collect(Collectors.toMap(OptionEntity::getOptionId, o -> o));
        for (int i = 0; i < ids.size(); i++) {
            byId.get(ids.get(i)).setOptionOrder(i); // 陣列位置 = 新順序
        }

        options.sort(Comparator.comparing(OptionEntity::getOptionOrder));
        return options; // @Transactional 結束時自動存回
    }
}
