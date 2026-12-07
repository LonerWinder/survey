package com.survey.backend.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.survey.backend.Entity.AnswerEntity;
import com.survey.backend.Entity.BlockEntity;
import com.survey.backend.Entity.OptionEntity;
import com.survey.backend.Entity.ResponseEntity;
import com.survey.backend.Entity.SurveyEntity;
import com.survey.backend.Entity.UserEntity;
import com.survey.backend.Repository.AnswerRepository;
import com.survey.backend.Repository.BlockRepository;
import com.survey.backend.Repository.OptionRepository;
import com.survey.backend.Repository.ResponseRepository;
import com.survey.backend.Repository.SurveyRepository;
import com.survey.backend.Repository.UserRepository;

@Service
public class ResponseService {
    private final SurveyRepository surveyRepository;
    private final UserRepository userRepository;
    private final BlockRepository blockRepository;
    private final OptionRepository optionRepository;
    private final ResponseRepository responseRepository;
    private final AnswerRepository answerRepository;

    public ResponseService(SurveyRepository surveyRepository, UserRepository userRepository,
            BlockRepository blockRepository, OptionRepository optionRepository,
            ResponseRepository responseRepository, AnswerRepository answerRepository) {
        this.surveyRepository = surveyRepository;
        this.userRepository = userRepository;
        this.blockRepository = blockRepository;
        this.optionRepository = optionRepository;
        this.responseRepository = responseRepository;
        this.answerRepository = answerRepository;
    }

    public static final int ESSAY_MAX_LENGTH = 500;

    /** 一題的作答：選擇題用 optionIds，問答題用 text */
    public record AnswerInput(Integer blockId, List<Integer> optionIds, String text) {
    }

    /** 回傳給前端的結果：沒填過時 answered=false；不計分的問卷 score、total 是 null */
    public record Result(boolean answered, LocalDateTime time, Double score, Integer total) {
        static Result notAnswered() {
            return new Result(false, null, null, null);
        }
    }

    private SurveyEntity findSurvey(Integer surveyId) {
        return surveyRepository.findById(surveyId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "問卷不存在"));
    }

    private static boolean isChoice(BlockEntity b) {
        return "SINGLE".equals(b.getBlockType()) || "MULTIPLE".equals(b.getBlockType());
    }

    /** 會計分的題目：必填的選擇題、分數 > 0、而且至少設定了一個正確答案 */
    private static boolean isScorable(BlockEntity b, List<OptionEntity> options) {
        return isChoice(b) && b.isBlockRequired()
                && b.getBlockPoint() != null && b.getBlockPoint() > 0
                && options.stream().anyMatch(OptionEntity::isOptionAnswer);
    }

    /** 這份問卷的總分（只算會計分的題目） */
    private int totalPoint(List<BlockEntity> blocks, Map<Integer, List<OptionEntity>> optionsByBlock) {
        return blocks.stream()
                .filter(b -> isScorable(b, optionsByBlock.get(b.getBlockId())))
                .mapToInt(BlockEntity::getBlockPoint)
                .sum();
    }

    private Map<Integer, List<OptionEntity>> loadOptions(List<BlockEntity> blocks) {
        Map<Integer, List<OptionEntity>> map = new HashMap<>();
        for (BlockEntity b : blocks) {
            map.put(b.getBlockId(), isChoice(b)
                    ? optionRepository.findByOptionBlock_BlockIdOrderByOptionOrderAsc(b.getBlockId())
                    : List.of());
        }
        return map;
    }

    /**
     * 一題的得分。
     * 單選：選到正確答案得滿分，否則 0。
     * 多選：依比例給分 = 分數 × max(0, 選對的數量 - 選錯的數量) / 正確答案數量。
     */
    private static double scoreOf(BlockEntity b, List<OptionEntity> options, Set<Integer> picked) {
        Set<Integer> correct = options.stream()
                .filter(OptionEntity::isOptionAnswer)
                .map(OptionEntity::getOptionId)
                .collect(Collectors.toSet());
        int point = b.getBlockPoint();
        if ("SINGLE".equals(b.getBlockType())) {
            return picked.stream().anyMatch(correct::contains) ? point : 0;
        }
        long right = picked.stream().filter(correct::contains).count();
        long wrong = picked.size() - right;
        return point * Math.max(0, right - wrong) / (double) correct.size();
    }

    private static double round2(double v) {
        return Math.round(v * 100) / 100.0;
    }

    /** GET：自己填過了沒，填過的話回傳時間和得分 */
    @Transactional(readOnly = true)
    public Result findMine(Integer userId, Integer surveyId) {
        SurveyEntity survey = findSurvey(surveyId);
        Optional<ResponseEntity> mine = responseRepository
                .findByResponseSurvey_SurveyIdAndResponseUser_UserId(surveyId, userId);
        if (mine.isEmpty())
            return Result.notAnswered();

        ResponseEntity r = mine.get();
        Integer total = null;
        if (survey.isSurveyPoint()) {
            List<BlockEntity> blocks = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
            total = totalPoint(blocks, loadOptions(blocks));
        }
        return new Result(true, r.getResponseTime(), r.getResponseScore(), total);
    }

    /** POST：送出作答。每個人只能填一次 */
    @Transactional
    public Result submit(Integer userId, Integer surveyId, List<AnswerInput> inputs) {
        SurveyEntity survey = findSurvey(surveyId);

        // 1. 能不能填
        if (survey.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "不能填寫自己的問卷");
        if (survey.isSurveyArchive())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "問卷已封存");
        LocalDateTime now = LocalDateTime.now();
        if (now.isBefore(survey.getSurveyStart()) || now.isAfter(survey.getSurveyEnd()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "目前不在開放填寫的時間內");
        if (responseRepository.existsByResponseSurvey_SurveyIdAndResponseUser_UserId(surveyId, userId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "已經填寫過這份問卷");

        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "使用者不存在"));

        // 2. 整理送來的作答：每題只能出現一次，而且必須屬於這份問卷
        List<BlockEntity> blocks = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
        Map<Integer, BlockEntity> blockById = blocks.stream()
                .collect(Collectors.toMap(BlockEntity::getBlockId, b -> b));
        Map<Integer, AnswerInput> inputByBlock = new HashMap<>();
        for (AnswerInput in : inputs == null ? List.<AnswerInput>of() : inputs) {
            if (in == null || in.blockId() == null || !blockById.containsKey(in.blockId()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "題目不屬於此問卷");
            if (inputByBlock.put(in.blockId(), in) != null)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "同一題不能重複作答");
        }

        Map<Integer, List<OptionEntity>> optionsByBlock = loadOptions(blocks);

        // 3. 逐題驗證，先全部驗證完才寫入資料庫
        record Checked(BlockEntity block, String text, List<OptionEntity> picked) {
        }
        List<Checked> checked = new ArrayList<>();
        for (BlockEntity b : blocks) {
            AnswerInput in = inputByBlock.get(b.getBlockId());
            String title = "「" + b.getBlockTitle() + "」";

            if ("TEXT".equals(b.getBlockType())) {
                continue; // 說明欄不用作答
            }
            if ("ESSAY".equals(b.getBlockType())) {
                String text = in == null || in.text() == null ? "" : in.text().trim();
                if (text.isEmpty()) {
                    if (b.isBlockRequired())
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, title + "為必填");
                    continue;
                }
                if (text.length() > ESSAY_MAX_LENGTH)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            title + "的回答不能超過 " + ESSAY_MAX_LENGTH + " 字");
                checked.add(new Checked(b, text, List.of()));
                continue;
            }

            // 選擇題
            Set<Integer> ids = in == null || in.optionIds() == null
                    ? Set.of()
                    : new LinkedHashSet<>(in.optionIds());
            if (ids.isEmpty()) {
                if (b.isBlockRequired())
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, title + "為必填");
                continue;
            }
            if ("SINGLE".equals(b.getBlockType()) && ids.size() > 1)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, title + "只能選一個選項");
            Map<Integer, OptionEntity> optionById = optionsByBlock.get(b.getBlockId()).stream()
                    .collect(Collectors.toMap(OptionEntity::getOptionId, o -> o));
            List<OptionEntity> picked = new ArrayList<>();
            for (Integer id : ids) {
                OptionEntity o = optionById.get(id);
                if (o == null)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, title + "的選項不存在，請重新整理");
                picked.add(o);
            }
            checked.add(new Checked(b, null, picked));
        }

        // 4. 寫入
        ResponseEntity response = responseRepository.save(new ResponseEntity(survey, user));
        List<AnswerEntity> answers = new ArrayList<>();
        for (Checked c : checked) {
            if (c.text() != null) {
                answers.add(new AnswerEntity(response, c.block(), null, c.text()));
            } else {
                for (OptionEntity o : c.picked()) {
                    answers.add(new AnswerEntity(response, c.block(), o, null));
                }
            }
        }
        answerRepository.saveAll(answers);

        // 5. 計分
        Integer total = null;
        if (survey.isSurveyPoint()) {
            double score = 0;
            for (Checked c : checked) {
                List<OptionEntity> options = optionsByBlock.get(c.block().getBlockId());
                if (c.text() == null && isScorable(c.block(), options)) {
                    Set<Integer> picked = c.picked().stream()
                            .map(OptionEntity::getOptionId).collect(Collectors.toSet());
                    score += scoreOf(c.block(), options, picked);
                }
            }
            response.setResponseScore(round2(score));
            total = totalPoint(blocks, optionsByBlock);
        }

        return new Result(true, response.getResponseTime(), response.getResponseScore(), total);
    }

    // ===== 統計（只有問卷建立者能看） =====

    /** 填答者：誰、什麼時候填、得分（不計分的問卷 score 是 null） */
    public record RespondentStat(Integer responseId, String userName, LocalDateTime time, Double score) {
    }

    /** 選項；answer = 是否為正確答案 */
    public record OptionStat(Integer optionId, String text, boolean answer) {
    }

    /** 某個人在某一題的作答：選擇題用 optionIds，問答題用 text；score 只有會計分的題目才有值 */
    public record AnswerStat(Integer responseId, List<Integer> optionIds, String text, Double score) {
    }

    /** 一題的統計資料；scorable = 這題會不會計分（用來決定要不要顯示答對率） */
    public record BlockStat(Integer blockId, String type, String title, String subtitle,
            Integer point, boolean scorable, List<OptionStat> options, List<AnswerStat> answers) {
    }

    public record Stats(String surveyName, int responseCount, boolean point, Integer total,
            List<RespondentStat> respondents, List<BlockStat> blocks) {
    }

    /** GET：整份問卷的作答統計。只回傳原始作答，票數、比例等由前端計算 */
    @Transactional(readOnly = true)
    public Stats stats(Integer userId, Integer surveyId) {
        SurveyEntity survey = findSurvey(surveyId);
        if (!survey.getSurveyBuilder().getUserId().equals(userId))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "只能查看自己問卷的結果");

        List<BlockEntity> blocks = blockRepository.findByBlockSurvey_SurveyIdOrderByBlockOrderAsc(surveyId);
        Map<Integer, List<OptionEntity>> optionsByBlock = loadOptions(blocks);
        List<ResponseEntity> responses = responseRepository
                .findByResponseSurvey_SurveyIdOrderByResponseTimeAsc(surveyId);
        List<AnswerEntity> answers = answerRepository.findByAnswerResponse_ResponseSurvey_SurveyId(surveyId);

        // blockId -> responseId -> 這個人在這題的作答（選擇題可能有多列）
        Map<Integer, Map<Integer, List<AnswerEntity>>> grouped = new HashMap<>();
        for (AnswerEntity a : answers) {
            grouped.computeIfAbsent(a.getAnswerBlock().getBlockId(), k -> new LinkedHashMap<>())
                    .computeIfAbsent(a.getAnswerResponse().getResponseId(), k -> new ArrayList<>())
                    .add(a);
        }

        List<BlockStat> blockStats = new ArrayList<>();
        for (BlockEntity b : blocks) {
            List<OptionEntity> options = optionsByBlock.get(b.getBlockId());
            boolean scorable = survey.isSurveyPoint() && isScorable(b, options);
            Map<Integer, List<AnswerEntity>> byResponse = grouped.getOrDefault(b.getBlockId(), Map.of());

            List<AnswerStat> answerStats = new ArrayList<>();
            for (ResponseEntity r : responses) {
                List<AnswerEntity> list = byResponse.get(r.getResponseId());
                if (list == null || list.isEmpty())
                    continue; // 這個人沒有回答這題（非必填）
                if ("ESSAY".equals(b.getBlockType())) {
                    answerStats.add(new AnswerStat(r.getResponseId(), null, list.get(0).getAnswerText(), null));
                } else {
                    List<Integer> ids = list.stream()
                            .filter(a -> a.getAnswerOption() != null)
                            .map(a -> a.getAnswerOption().getOptionId())
                            .toList();
                    Double score = scorable ? round2(scoreOf(b, options, Set.copyOf(ids))) : null;
                    answerStats.add(new AnswerStat(r.getResponseId(), ids, null, score));
                }
            }

            List<OptionStat> optionStats = options.stream()
                    .map(o -> new OptionStat(o.getOptionId(), o.getOptionText(), o.isOptionAnswer()))
                    .toList();
            blockStats.add(new BlockStat(b.getBlockId(), b.getBlockType(), b.getBlockTitle(),
                    b.getBlockSubTitle(), b.getBlockPoint(), scorable, optionStats, answerStats));
        }

        List<RespondentStat> respondents = responses.stream()
                .map(r -> new RespondentStat(r.getResponseId(), r.getResponseUser().getUserName(),
                        r.getResponseTime(), r.getResponseScore()))
                .toList();
        Integer total = survey.isSurveyPoint() ? totalPoint(blocks, optionsByBlock) : null;
        return new Stats(survey.getSurveyName(), responses.size(), survey.isSurveyPoint(), total, respondents, blockStats);
    }
}
