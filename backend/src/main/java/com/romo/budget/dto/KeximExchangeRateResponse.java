package com.romo.budget.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.io.Serializable;

@Getter
@Setter
@NoArgsConstructor
public class KeximExchangeRateResponse implements Serializable {
    private static final long serialVersionUID = 1L;

    @JsonProperty("result")
    private Integer result; // 1 : 성공, 2 : DATA코드 오류, 3 : 인증코드 오류, 4 : 일일제한횟수 마감

    @JsonProperty("cur_unit")
    private String curUnit; // 통화코드

    @JsonProperty("cur_nm")
    private String curNm; // 국가/통화명

    @JsonProperty("ttb")
    private String ttb; // 전신환(송금) 받으실때

    @JsonProperty("tts")
    private String tts; // 전신환(송금) 보내실때

    @JsonProperty("deal_bas_r")
    private String dealBasR; // 매매 기준율

    @JsonProperty("bkpr")
    private String bkpr; // 장부가격

    @JsonProperty("yy_efee_r")
    private String yyEfeeR; // 년환가료율

    @JsonProperty("ten_dd_efee_r")
    private String tenDdEfeeR; // 10일환가료율

    @JsonProperty("kftc_deal_bas_r")
    private String kftcDealBasR; // 서울외국환중개 매매기준율

    @JsonProperty("kftc_bkpr")
    private String kftcBkpr; // 서울외국환중개 장부가격
}
