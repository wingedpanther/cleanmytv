# Known devices

A per-model quick-reference of the debloat lists bundled with the app, generated from
`resources/upstream/examples/*/debloat.txt` headers — the authoritative detail lives in each
list file. Use it to look your TV up before connecting; the app itself picks the matching
list automatically during **Clean up**. An unlisted model still gets a starting point: lists from
its brand come first, and there are the packages other TVs disable.

The lists come from upstream cleanyourtv. The launcher the app installs is CleanMyTV Home, which
needs Android 9 or newer. On a TV in the OS column below 9, use the lists for debloat only.

| Model | OS | Stock launcher | Notes |
|---|---|---|---|
| Acer R3 (SCBC device R3, Realtek rtd2841a), India | 14 | `com.google.android.tvlauncher` | - |
| Acer P Series AR32AP2841HDFL 32" HD (SCBC R1, Realtek RTD2841), India | 11 | `com.google.android.tvlauncher` | - |
| Acer AR32HDIGU2841AT 32" HD (device R3_GTV, MOKA, Realtek RTD2841A), India | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Acer AR55AR2851UDPRO 55" (SCBC R4, Realtek rtd2851m), India | 14 | `com.google.android.tvlauncher` | needs pairing |
| AiPro2K (Expressluck, dongnae; Changhong AI PONT family) | 14 | `com.google.android.apps.tv.launcherx` | - |
| AiPro4K (Expressluck, sepolia; Changhong AI PONT family) | 14 | `com.google.android.apps.tv.launcherx` | - |
| AIWA AI PONT SA (Changhong, osaka, ISDB86AW) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Alwtniet HY320 Mini projector (device adt3, Askey; Allwinner/HTC firmware), 1 GB, 720p | 11 | - | - |
| Amazon Fire TV, AFTDEC012E (ginza), Android 11 | - | - | - |
| Amazon Fire TV smart TV (AFTEU014, greta, MediaTek m7322), Germany | 9 | - | - |
| Amazon Fire TV 4K smart TV, 50" and 75" Omni Series (AFTTIFF43, brandenburg) | 9 | - | - |
| Amazon Fire TV Stick, 3rd gen 2020 (AFTSSS, sheldonp), India | 9 | - | streaming box (no inputs) |
| Amazon Fire TV Stick 4K, 1st gen 2018 (AFTMM, mantis) | 7.1 | - | - |
| Amazon Fire TV Stick 4K, 2nd gen 2023 (AFTKM, karat), Brazil | 11 | - | - |
| Amazon Fire TV Stick 4K Max, 1st gen 2021 (AFTKA, kara), Colombia | 9 | - | - |
| Amazon Fire TV Stick 4K Max, 2nd gen 2023 (AFTKRT, karat), Indonesia | 11 | - | - |
| Amazon Fire TV Stick Lite / HD, 1st gen 2020 (AFTSS, sheldon) | 9 | - | - |
| Anker Nebula Cosmos projector D2140 (D2140-Cosmos, SDMC/Amlogic, 2 GB), Vietnam | 9 | `com.google.android.tvlauncher` | - |
| Anker Nebula projector D2426 (D2426_CapsuleIIIPro, baekdu, SDMC/MediaTek m7632, 1.7 GB)... | 14 | `com.google.android.tvlauncher` | needs pairing |
| Anker Nebula Mars 3 Air projector D2325 (Nebula_Mars_2_V2, taihang, MediaTek m7332), Po... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| AQUA MatrixTV EE 50" 4K (Haier, AQ9676EU, omonia, MediaTek), Indonesia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Artel 43D1200B (Yandex TV / YaOS, CVTE, MediaTek m5621), Uzbekistan | 9 | - | - |
| Artel A55LU8500 (device R3GS, MOKA, Realtek RTD2841A), Uzbekistan | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Artel smart TV (CVTE TP.MT5510S.PB782, cvt_mt5863_eu, SMART_TV), Uzbekistan | 7.0 | `com.cvte.tv.launcher` | - |
| ASUS M1G Google TV (MOKA, dahu, Realtek RTD2851F), US | 11 | `com.google.android.apps.tv.launcherx` | - |
| Aurzen BOOM Air portable projector (SDMC, AURZEN_BOOMAIR, himalaya, MediaTek m7332) | 11 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Beko B43B880B (Arçelik, sinchon, MediaTek), Turkey | 11 | `com.google.android.tvlauncher` | - |
| Bell Fibe TV (ARRIS VIP7802) | 11 | `com.custom.tvlauncher` | - |
| BenQ E55-735 (Changhong AI PONT, DVB96BQ) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| BenQ E55-750 (Changhong AI PONT, DVB96BQ) | - | `com.google.android.apps.tv.launcherx` | needs pairing |
| BenQ E55-760 (Changhong AI PONT, GTVU64BQ, board alimos) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| BenQ E65-730 (Changhong AI PONT, longshan) | 11 | `com.google.android.tvlauncher` | - |
| BenQ GP520 projector (SDMC, BenQGP01, khandala, MediaTek m7632) | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| BenQ GV32 portable projector (SDMC, BenQ_GV01, himalaya, MediaTek m7332) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| BenQ QS01 Android TV dongle for BenQ projectors (Inspur, Amlogic S905Y2, 2 GB) | 12 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| BenQ QS02 Android TV stick for BenQ projectors (SDMC, YUL, Amlogic S905Y4, 2 GB) | 14 | `com.google.android.tvlauncher` | needs pairing |
| BGH Smart TV (reported model; UKNV.260821.001) | 14 | `com.google.android.tvlauncher` | - |
| BPL 32H-E5341 (Changhong AI PONT, osaka, DVB86BL) | - | `com.google.android.apps.tv.launcherx` | needs pairing |
| BTV B11 (franklin, Amlogic), streaming box | 9 | `com.bb.launcher2` | streaming box (no inputs) |
| BTV B13 (ohm, Amlogic/Droidlogic), streaming box | 11 | `com.bb.launcher2` | streaming box (no inputs) |
| BYINTEK T5 Max projector (built-in Google TV stick: SkyworthDigital YYT, Amlogic), Brazil | 14 | `com.google.android.apps.tv.launcherx` | - |
| BYINTEK Love U4 projector, 1080P (Skyworth RG_HS352, HiSilicon Hi3751V350, 1 GB), Brazil | 9 | `com.zeasn.whale.saas` | - |
| CANDY Android TV DVB (Haier, MediaTek m7332) | 14 | `com.google.android.tvlauncher` | - |
| Caxium 58" 147 cm UHD Smart TV (Realtek RTD285O, RTK2851P, TopTech + Zeasn), Colombia | 9 | - | - |
| Cecotec VQU10065S 65" QLED (Vestel-built, shandao, MediaTek), Spain | 14 | `com.google.android.tvlauncher` | - |
| Challenger 32T22 BT (cvt_mt5863_col, board TP.MT5510.PB781, MediaTek MT5659, 1 GB RAM),... | 7.0 | `com.cvte.tv.launcher` | - |
| Challenger R3 (SCBC R3, Realtek rtd2841a, 1.5 GB RAM), Colombia | 11 | `com.google.android.tvlauncher` | - |
| Chihi HX P30 projector (Allwinner H713, h713m_tuna_p3, 1 GB) | 11 | - | - |
| CHiQ AI PONT (DVB93CQ); also OK. ODL 43951UC-TAB (DVB93KO), Changhong AI PONT (ikebukuro) | 11 | `com.google.android.tvlauncher` | - |
| CHiQ AI PONT (Changhong GTVU65, dangni, MediaTek mt5867); also CHiQ L32FM10V | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| CHiQ M75Q10S 75" 4K (Changhong "AI PONT MAX FF", G4FFDVB87, ventura, MediaTek mt5889) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| CHiQ U43QM8V 43" (Changhong AI PONT, DVB99CQ, changi) | 11 | `com.google.android.apps.tv.launcherx` | - |
| Compac ATV R2 (SCBC R2, Realtek RTD285O) | 9 | `com.google.android.tvlauncher` | - |
| Continental Edison CELED50SAV222B6 (Expressluck guandu, MediaTek m7632), France | 14 | `com.google.android.tvlauncher` | - |
| Skyworth Coocaa K3 Pro 90P3D Max (8R145_P3DM, Realtek RTD2885N), China market | - | - | - |
| Coocaa P9 projector (MediaTek mt5862), China | - | - | - |
| Daewoo 50DM62UA (Vestel finch) | 14 | `com.google.android.tvlauncher` | - |
| Dangbei Atom laser projector (SDMC, Dangbei_DBOD02, himalaya, MediaTek m7332, 2 GB) | - | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Dcolor GD2 (YHT) | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| DEXP 65UHG2 (HKC 4K PA Google TV, HKC_4K_GTV_PA, lakeside) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| DEXP A651 (Changhong AI PONT, longshan); also Hyundai AI PONT (H-LED50QBU7500) | 14 | `com.google.android.tvlauncher` | - |
| Dialog ViU (SEI Robotics SEI103DL, Amlogic, NES middleware), Sri Lanka | 9 | `com.dialog.tv` | streaming box (no inputs) |
| Durabrand DB Android TV 4K (DURAT32ISDB, dupont, m7332 Haier/CVTE) | 11 | `com.google.android.tvlauncher` | - |
| DYON 2K Android TV (MTC, komagome, MediaTek m5621), Germany | 11 | `com.google.android.tvlauncher` | - |
| EKO 2K Google TV (MTC-built, tennoji, MediaTek mt5867 / T56) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| EKO 4K Android TV (bangbae, MTC, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| Element E450AD65G (65" 4K Google TV, kaitak, MTC/MediaTek), US | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| ENGY AI PONT (DVB64; Changhong build, set reports CHiQ, device alimos) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Epson EF-21 laser projector (SDMC, HB35, himalaya, MediaTek m7332) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Epson LS800 laser projector (Askey HA90 module, sti6202d101, Amlogic) | 14 | `com.google.android.tvlauncher` | needs pairing |
| Essentiel b R3 (SCBC device R3, Realtek rtd2841a), France | 11 | `com.google.android.tvlauncher` | - |
| FFalcon (雷鸟) 鹤6 PRO 65S585C Pro (China, tcl_mt5879_cn, MediaTek MT9653) | 11 | `com.tcl.cyberui` | - |
| FFalcon (雷鸟) 鹏6 55S375C (China, 55" 4K, tc8000_ay30a2, Amlogic ohm TC8000, 3 GB) | 11 | `com.tcl.cyberui` | - |
| FFalcon (雷鸟) r34a0, China (V8-A920T01-LF1V147, Amlogic T920), 1 GB | 1.1 | - | - |
| Formovie Laser 4K projector / Formovie Theater (hanlla, MediaTek T31 / m7632, 1.8 GB) | 14 | `com.google.android.tvlauncher` | - |
| Formovie / Fengmi projector MiProjM05 (eva, Amlogic) | 9 | `com.google.android.tvlauncher` | - |
| Formovie Theater (L206FGN-X2, koroli, MediaTek m7632) | - | `com.google.android.apps.tv.launcherx` | - |
| Formovie XMing Page One projector (XMM2101, tianshan, MediaTek MT9630) | - | `com.google.android.apps.tv.launcherx` | - |
| Formuler Z10 Neo | 10 | - | - |
| Freebox Player POP (Free, fbx8am, Amlogic), IPTV/DVB-T box | 10 | - | - |
| Gadnic PROJ100W projector (built-in Google TV stick: SkyworthDigital YYT, Amlogic HP46B... | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Glofiish iX 40 Smart 40" (RealtekATV, Android TV 7.1.1) | 1.1 | `com.hikeen.transfer` | - |
| Google Chromecast with Google TV 4K (sabrina) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| Google Chromecast with Google TV HD (boreal) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| Google TV Streamer 4K (kirkwood, GZRNL) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| Grundig 50 GFU 7850 B 50" (Arçelik, CO3Plus, sinchon, MediaTek), Turkey | 11 | `com.google.android.tvlauncher` | - |
| Grundig 50VLX22LDLBV (Arçelik, CO3Plus, sinchon, MediaTek), Netherlands | 11 | `com.google.android.tvlauncher` | - |
| Grundig Android UHD TV (Arçelik, GxGrNM, kunyang, MediaTek), Turkey | 14 | `com.google.android.tvlauncher` | - |
| HAAM HM4K75S11TND (SCBC R4) | 11 | `com.google.android.tvlauncher` | - |
| Haier Android TV DVB2K (broadway, HaierATVT56DVB; also sold as the CANDY Android TV DVB... | 11 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Haier H32S80EFX (MatrixTV CE, HRT56EU, deto, MediaTek), Thailand | 14 | `com.google.android.apps.tv.launcherx` | - |
| Haier H75S5UG (HaierATVT32DVB, dupont, MediaTek m7332) | 14 | `com.google.android.tvlauncher` | needs pairing |
| Haier MatrixTV GE (HR9216EU, haeundae, MediaTek), EU | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Haier HRA962X2 (HRA962X2_2G_ALI6G_A) | 9 | - | - |
| Haier L55F5 (LRM9633_ALI7H_A) | - | - | - |
| Haier MatrixTV BE | 14 | `com.google.android.apps.tv.launcherx` | - |
| Haier MatrixTV DE (HR9676EUF, omonia, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Haier OLED TV AE (HRT51EUOL, irvine, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Hikeen smart TV ("Smart"/SmartTV, Realtek RTD285O, Zeasn) | 9 | - | - |
| Hisense 40A4H (SmartTV, hayward, huashan_na; Hisense/CVTE board, MediaTek mt5867), US | 14 | `com.google.android.tvlauncher` | needs pairing |
| Hisense VIDAA_TV (MTK9255 / mt5862), China; retail model 40E2F | 9 | - | streaming box (no inputs) |
| Hisense 55D3KH (VIDAA_TV, MediaTek MT9603, board D3K), China | 11 | - | - |
| Hisense 65D62QH (VIDAA_TV, MediaTek MT9653), China | 11 | - | - |
| Hisense 65E5H / 85U7G PRO (VIDAA_TV, MediaTek MT9652, hisense_m7642_cn), China | 9 | - | - |
| Hisense 65U8H (wuyishan, MediaTek MT9900), US | 11 | `com.google.android.apps.tv.launcherx` | - |
| Hisense 85E7Q (VIDAA_TV, MediaTek MT9655), China | 14 | - | - |
| Hisense VIDAA_TV (AMLOGICT963), China; retail model unconfirmed | 9 | - | - |
| Hisense E5Q Pro (VIDAA_TV, MediaTek MT9653), China | 11 | - | - |
| Hisense 55QD6QF / 43QD65QFC Fire TV (AFTOLCBC82, ginza), Canada and US | 11 | - | - |
| Hisense Fire TV (AFTCIBFBD1, coyote, MediaTek), US | 11 | - | - |
| Hisense HG9 (HiSmart 4K A4FFM) | 9 | `com.google.android.tvlauncher` | needs pairing |
| Hisense HiSmart 2K ATV4 (hamamatsucho), India | 11 | `com.google.android.tvlauncher` | - |
| Hisense HiSmartTV A4 (xiaoyushan, MStar m7322), India | 9 | `com.google.android.tvlauncher` | - |
| Hisense HiSmartTV A4 (xiaoyushan, MStar m7322), Android 11 firmware RTT2.221108.001 | 11 | `com.google.android.tvlauncher` | needs pairing |
| Hisense SmartTV 4K FFM (huangshan, MediaTek), Latin America; also the US Hisense U9DG a... | 10 | `com.google.android.tvlauncher` | needs pairing |
| Hisense SmartTV 4K FFM (songshan, MediaTek m7632); also the US Hisense 50A6H4 and 65U6G... | - | `com.google.android.apps.tv.launcherx` | - |
| Hisense SmartTV 4K FFM (lushan, MediaTek MT9676), Mongolia; Hisense 65QD5N and 43A7N (l... | 12 | `com.google.android.apps.tv.launcherx` | - |
| Hisense U7 / 55U7SG (wutaishan, MediaTek MT9690), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Hisense U75 / 75U75N / 65U7ESG / 65U86LUA / 75U75LUA (hengshan, MediaTek), Latin Americ... | 12 | `com.google.android.apps.tv.launcherx` | - |
| Hisense 65U75K (hengshan, MediaTek), US | 14 | `com.google.android.apps.tv.launcherx` | - |
| Hitachi 65QLEDSM20 (MTC, bangbae, MediaTek m7322), Australia | 11 | `com.google.android.tvlauncher` | - |
| Hitachi CDH-LE32SMART21 (TCL-built C06, C06_2K_GB, MediaTek MT9221, 1 GB), Argentina | 11 | `com.google.android.tvlauncher` | - |
| Homatics Box 4K V2 (SEI, SEID00BHMG, device HPH, Amlogic S905X5M) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| Homatics Box R 4K Plus (SEI Robotics, SEI804HM, device YYJ, Amlogic S905X4) | 14 | `com.google.android.tvlauncher` | needs pairing |
| Home+ STB-6252C (中嘉寬頻, Inspur, MT5221), DVB-C/OTT box | 11 | `com.inspur.isoc.launcher` | - |
| HOTACK L018 Smart Projector (Allwinner H713, reports ADT-3, LuminaOS) | 11 | - | - |
| HOTACK SMART2KPJT projector, "Whale TV 95C8" (Amlogic am30b8, WhaleOS S8E, Zeasn firmware) | 13 | `com.zeasn.whaleos.launcher3` | needs pairing |
| HY320 projector (t950s_be311, Google-certified Android TV) | 13 | - | - |
| Impex evoQ 4K (Changhong, GTVU64IP, board alimos, MediaTek mt5896), India | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| INCLO Google TV 4K (KTC, Realtek, khardi, KTC_INCLO_4K_EU_23GV1), Taiwan | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Indurama Google TV 4K (KTC hongkong, ISDB) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Insignia 42" F20 Fire TV (NS-42F201NA22, AFTEAMR311, blanche) | 1.2 | - | - |
| Insignia 55" F30 4K Fire TV (NS-55F301NA25, AFTDCT31, duckie) | 9 | - | - |
| Jio STB C200A (Jio, 4KOTTSTB, MSTB, Amlogic) | - | `com.iwedia.ui.rjio.launcher.reliance` | - |
| JMGO N1S 4K projector (S91A, lonavla, MediaTek m7632) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| JMGO N1S projector (K80A, holan, MediaTek m7332), Australia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| JVC 4K ISDB TV (KTC, KTC_JVC_4K_ISDB_22GV1, hongkong, MediaTek m7632) | 11 | `com.google.android.apps.tv.launcherx` | needs pairing |
| JVC 4K Smart TV (KTC, MediaTek merak / mt5896, elliniko, KTC_JVC_4K_24GV1) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| JVC Android TV (Vestel-built, BARTU_Jvc, menlo, MediaTek mt5867), Spain | 11 | `com.google.android.tvlauncher` | - |
| JVC LT-39VAH3055 (Vestel tokyo, MediaTek), build RTOC.250820.001 | 11 | `com.google.android.tvlauncher` | - |
| JVC LT-43KM348 (KTC-built, KTC_JVC_2K_25GV1, jagalchi, MediaTek mt5867 / T56) | 14 | `com.google.android.apps.tv.launcherx` | - |
| JVC LT-43KM4584 | - | `com.google.android.apps.tv.launcherx` | - |
| JVC LT55MB508 (MTC, seocho, MediaTek MSD6886), Brazil | 11 | `com.google.android.tvlauncher` | - |
| JVC LT-58CA810 (UK 4K Android TV, MTC, MTCMSD6886UK, sadang, MediaTek m7322), UK | 11 | `com.google.android.tvlauncher` | - |
| KAGIS 4K Android TV (Expressluck yeongdeungpo, MediaTek m7322, CVTE) | 11 | `com.google.android.tvlauncher` | - |
| Kalley 43G200 (device R3_GTV, MOKA, Realtek RTD2841A), Latin America | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Kalley R10G (device R10G, product ACER_FFM, MOKA, Realtek RTD2875P), Latin America | 14 | `com.google.android.apps.tv.launcherx` | - |
| Karbonn / Motorola / Thomson SWTV-20AE and Hyundai TV (Skyworth OEM, SW4H, MediaTek), I... | 10 | `com.google.android.tvlauncher` | - |
| KIVI 43U740NB (MTC, bangbae, MediaTek m7322), Ukraine | 11 | `com.google.android.tvlauncher` | needs pairing |
| KIVI 65U710KB (MTC/bangbae, MediaTek m7322, 1.3 GB), sold as "KIVI 4K Android TV" | 11 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Kodak 55CA0909 (SPPL-built, Skyworth SW3_ATV, MediaTek MT5886), India | 9 | `com.google.android.tvlauncher` | needs pairing |
| Kogan G7 (Expressluck, cottongreen, Realtek), Australia | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Kogan Google TV (Changhong CHiQ AI PONT, GTVU65KG, dangni, MediaTek mt5867), Australia | 14 | `com.google.android.apps.tv.launcherx` | - |
| Koryo 55" 4K Smart TV (CVTE TP.HV553.PC821B, HiSilicon Hi3751V553, 1 GB) | 7.0 | `com.cvte.tv.launcher.fall` | - |
| KTC 4K Smart TV (device hongkong, MediaTek), Taiwan | 14 | - | - |
| KUNFT K8415H40F (Changhong AI PONT, redwood, DVB92KT) | 11 | `com.google.android.tvlauncher` | needs pairing |
| Liberton LTV 24H01AT (Liberton, built by Changhong, device redwood), Ukraine | 11 | `com.google.android.tvlauncher` | - |
| Lumio Arc 5 Projector (MediaTek) | - | `com.google.android.apps.tv.launcherx` | - |
| Lumio Vision 7 55" (KTC ODM, Realtek, khardi, KTC_LUMIO_4K_EU_23GV1), India | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| LYNCAST X3AQ (H726 Focus) | 14 | - | - |
| Magcubic HY300 Pro projector (rk3566_rgo, device adt3, Askey) | 11 | - | - |
| Magcubic HY300 Pro+ projector (rk3566_rgo) | 14 | - | needs pairing |
| MarQ 4K Android TV (bangbae, MTC / MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| Master-G Android TV 2K (Expressluck martin, MASTERG_2K_ATV), Chile | 14 | `com.google.android.apps.tv.launcherx` | - |
| Master-G 2K Smart TV (KTC mountbaker, KTC_MASTER_G_2K_SA_22GV1), Chile | - | `com.google.android.apps.tv.launcherx` | - |
| Master-G MGA3200 (SCBC R1, Realtek; Android reports model `ATV R1`), Chile | 9 | `com.google.android.tvlauncher` | - |
| MECOOL KM2 (Strong LEAP-S1) | 14 | `com.google.android.tvlauncher` | - |
| MECOOL KM2 Plus | 14 | - | - |
| MediaTek m7332 board (Chinese "RP" firmware, sold unbranded) | 11 | - | streaming box (no inputs) |
| METZ 40MTC6120Z (METZ 2K TV, Skyworth shinagawa, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| Metz 43MUB8000 (Skyworth SW3H_ATV, MediaTek MT5886), Europe | 9 | `com.google.android.tvlauncher` | needs pairing |
| Motorola MT4310 (Newsan; Hisense board, hayward, MediaTek), Argentina | 11 | `com.google.android.tvlauncher` | - |
| Motorola SWTV-24AE-4K (Skyworth OEM, eleonas, MediaTek), India | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Motorola / Coocaa / Telefunken SWTV-24AE-FHD (24LP6000G, Skyworth OEM, beomil), India/S... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| MTC UK 2K Android TV (tabata, MediaTek m5621; JVC-family firmware, `android.autoinstall... | 11 | `com.google.android.apps.tv.launcherx` | - |
| Next NEK7 (SDT newton, MECOOL-built Amlogic), Turkey, streaming box | 9 | - | streaming box (no inputs) |
| Next Start Pro 4K TV Box (SDT HPR314-Next, Realtek RTD1325), Turkey, streaming box | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home; streaming box (no inputs) |
| Noblex DB58X7550 (Changhong AI PONT, ISDB93CH, sindorim, MediaTek m7322), Argentina | 11 | `com.google.android.tvlauncher` | - |
| Noblex DR55X9500 (Skyworth SW6H, MediaTek m7332, same board and firmware as `prismplus-... | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Noblex NoblexTV (Skyworth-built, shinjuku, MediaTek m5621), Argentina | 11 | `com.google.android.tvlauncher` | - |
| Nokia ATV R2 (SCBC R2, Realtek RTD285O) | 11 | `com.google.android.tvlauncher` | - |
| Nokia R4 smart TV (Realtek, R4) | 11 | `com.google.android.tvlauncher` | - |
| Nokia Streaming Box 8000 (Sagemcom/NES, SEI600NK4, HND, Amlogic) | 14 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Nokia Streaming Box 8010 (Sagemcom/NES, SEI804NK, YYJ, Amlogic) | 14 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Nonete portable projector (Allwinner H726, h726_p2, reports ADT-3), 1 GB, 720p | 14 | - | needs pairing |
| NVIDIA SHIELD TV 2015 (foster) | 11 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| NVIDIA SHIELD TV 2017 (darcy) | 11 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| NVIDIA SHIELD TV 2019 tube (P3430, sif) | 11 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| NVIDIA SHIELD TV Pro 2019 (P2897, mdarcy) | 11 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| OK. AI PONT (Changhong, ikebukuro, MediaTek), Italy; also Nikkei DVB91NK; also Saba SA4... | 11 | `com.google.android.tvlauncher` | - |
| OnePlus TV (C00, Cebu, MediaTek m7632), India | 11 | `com.google.android.tvlauncher` | - |
| OnePlus TV (Dosa, Oneplus_Dosa_IN) | 11 | `com.google.android.tvlauncher` | - |
| OnePlus TV (D00, Dubai) | 14 | `com.google.android.tvlauncher` | needs pairing |
| OnePlus Y1 43" / Model Y 32" (Y Series, shibuya) | 11 | `com.google.android.tvlauncher` | - |
| onn. 4K Plus Streaming (2025, Walmart; coffey, Amlogic S905X5M), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home; streaming box (no inputs) |
| onn 4K Pro Streaming Device (Gen 2, Walmart; jarvis2, Amlogic S905X5M), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| onn 4K Streaming Box (2023, Walmart; YOC, Amlogic), US | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home; streaming box (no inputs) |
| OPPO K9 55 (OPPOCNM632) | - | - | - |
| Panasonic 4KTV-0SU (Skyworth-built SW4H, MediaTek m7332), Gulf region | 10 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Panasonic 4KTV-3MUP / TH-65MX660DX (MOKA R4_GTV, Realtek rtd2851m), Taiwan and India | 14 | `com.google.android.apps.tv.launcherx` | - |
| Panasonic 4KTV-3SU (Skyworth-built SW6H, MediaTek, same board as `thomson-sppl-4k-sw6h/... | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Panasonic 4KTV-JUP (Jupiter_PA, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| Panasonic ATV R2 (SCBC R2, Realtek RTD285O) | 11 | `com.google.android.tvlauncher` | - |
| Panasonic GS655 (Skyworth-built SW1, shibuya, MediaTek m5621) | 9 | `com.google.android.tvlauncher` | - |
| Panasonic Google TV LCD (OZUM_Panasonic, kowloon, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Panasonic TH-40HS550K (Skyworth-built, GS655 shibuya, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| PANAVOX Google TV (dongnae) | 14 | `com.google.android.apps.tv.launcherx` | - |
| PEAQ PTV 43AQU-5023C (Changhong, reports OK. AI PONT, dundas, MediaTek m7332) | 11 | `com.google.android.tvlauncher` | - |
| Philco Smart TV (Skyworth-built, sunnyvale, MediaTek; also sold as the Britania Smart T... | 14 | `com.google.android.tvlauncher` | needs pairing |
| Philips 24NA-4K (Skyworth SW10_Philips, eleonas, MediaTek MT9676), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Philips 32PFS6402/12 (TP Vision QM164E, QM16XE_F, MediaTek MT5861), France | 1.2 | `com.google.android.leanbacklauncher` | - |
| Philips 49PUS6561/12 / 55PUS6581/12 (TP Vision QM163E, QM16XE_U, MediaTek MT5890), Euro... | 8.0 | `com.google.android.tvlauncher` | - |
| Philips 50PUD7406/43 (TPV, PH0M_EA_T32, MStar/MediaTek), Chile; 55PUS7906/12, Lithuania... | 14 | `com.google.android.tvlauncher` | needs pairing |
| Philips 50PUF7099/T3 (TPV EBONY_V560, Hisilicon), China | 9 | - | - |
| Philips 50PUS8517/12 (TP Vision, PH1M_EA_9970A, MediaTek MT5895), Europe | 11 | `com.google.android.tvlauncher` | - |
| Philips 55OLED707/12 / 55OLED887/12 / 77OLED806/12 / 65OLED707/12 / 55OLED806/12 (TP Vi... | 11 | `com.google.android.tvlauncher` | - |
| Philips 55OLED708/12 (TPV, PH1M_WW_9972, MediaTek), Poland | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Philips 55OLED820/12 (TPV, PH1M_WW_9972, MediaTek), Czech Republic | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Philips 55POS9002/12 OLED (TP Vision TPM171E, PH7M_EU_5596, MediaTek MT5891), Europe | 8.0 | `com.google.android.tvlauncher` | - |
| Philips 55PUS7503/12, 50PUS7303/12, 49PUS7502/12, 55PUS7363/12 and 55OLED903/12 (TP Vis... | 8.0 | `com.google.android.tvlauncher` | - |
| Philips 65OLED706/12 (TP Vision, PH1M_EA_9970A, MediaTek MT5895), France; 55OLED706/12,... | 11 | `com.google.android.tvlauncher` | - |
| Philips 65OLED807/12 (TP Vision, PH1M_EA_9970A, MediaTek MT5895), Germany | 11 | `com.google.android.tvlauncher` | - |
| Philips 65OLED907/12 and 55OLED907/12 (TP Vision, PH1M_EA_9970A, MediaTek MT5895), UK a... | 11 | `com.google.android.tvlauncher` | - |
| Philips 65OLED908/12 (TPV, PH1M_WW_9972, MediaTek), France | 14 | `com.google.android.apps.tv.launcherx` | - |
| Philips 65PML9506/12 (TP Vision, PH1M_EA_9970A, MediaTek), Spain | 11 | `com.google.android.tvlauncher` | - |
| Philips 65PQT8169/56 (KTC, KTC_PHILIPS_4K_DVB_22GV1, hongkong, MediaTek m7632), UAE | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Philips 65PUS8102/12 / 65PUS8602/12 (TP Vision TPM171E, PH7M_EU_5596, MediaTek MT5891),... | 8.0 | `com.google.android.tvlauncher` | - |
| Philips 65PUS9435/12 / 55PUS9435/12 (TP Vision TPM191E, PH9M_EA_5599, MediaTek MT5887),... | 12 | `com.google.android.tvlauncher` | - |
| Philips 75PUS8303/12 (TP Vision TPM171E, PH7M_EU_5596, MediaTek MT5891), Austria | 8.0 | `com.google.android.tvlauncher` | - |
| Philips 75PUS8505/12 / 58PUS8555/12 (TP Vision TPM191E, PH9M_EA_5599, MediaTek MT5887),... | 12 | `com.google.android.tvlauncher` | - |
| Philips 77OLED810/12 (TPV, PH1M_WW_9972, MediaTek), Germany | 14 | `com.google.android.apps.tv.launcherx` | - |
| Philips 65PUS8729/60 (TPV, PH1M_WW_9972, MediaTek), Russia; 55OLED718/12, Bulgaria; 65O... | 14 | `com.google.android.apps.tv.launcherx` | - |
| Philips Google TV TA7 (TPV, PH3M_AL_T32, MediaTek), Brazil; 55PUD7908/77, Latin America... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Philips R8G Google TV (MOKA, whitefield, Realtek RTD2851F), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Philips Smart 4K TV (Skyworth, eleonas, MediaTek), India | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Philips TPM191E / 50PUS8505 / 55OLED854 / 65OLED804 / 50PUS7354 / 43PUS7304 / 50PUS7304... | 12 | `com.google.android.tvlauncher` | needs pairing |
| Polytron 2K (WLTV POLYTRON2K, hayward; Hisense/CVTE board, MediaTek mt5867), Indonesia | 11 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Portronics Beem 470 Smart LED Projector (Allwinner H713, 1 GB), India | 11 | - | - |
| PPTV p34a4p (Suning PPTV, Amlogic board), China | 1.1 | `com.pptv.launcher` | - |
| PRISM+ P4KA 4K AI TV (device SW6H, made by Skyworth/Coocaa) | 11 | `com.google.android.apps.tv.launcherx` | - |
| PRISM+ Q65 Ultra 2026 QLED 4K AI Google TV (R10G, PRISMPLUS_FFM, MOKA, Realtek RTD2875... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Prosonic Android TV (Vestel-built, BODRUM, finch, MediaTek m7332), Denmark | 14 | `com.google.android.tvlauncher` | - |
| RCA 2K Android TV (KONKA, device lasalle, Realtek RTD2841A, ISDB) | 11 | `com.google.android.tvlauncher` | - |
| RCA AI PONT SA (Changhong, redwood, ISDB92RC; also sold as realme 40-inch, AIWA AW32B4S... | 14 | `com.google.android.tvlauncher` | needs pairing |
| RCA RC50A21S-4KSM, Zeasn home (Toptech firmware RTK2851P, Realtek RTD2851P, board mac6p) | 9 | `com.zeasn.rca.toptech` | - |
| realme Smart TV (SW4H_FF, Skyworth board, MediaTek m7332) | 11 | `com.google.android.tvlauncher` | - |
| Redmi TV (MiTV-ANTL0, starwars) | - | - | - |
| Redmi TV (MiTV-MFTP0, alita), China firmware 23.2.10.6129 | - | `com.mitv.tvhome` | - |
| Redmi TV 43" (MiTV-MOOQ3, tarzan) | 11 | `com.google.android.tvlauncher` | - |
| U1 Max (Rockchip rk3328, generic box) | 9 | `com.droidlogic.mboxlauncher` | streaming box (no inputs) |
| RockTek G2 (RT-G2, SEI Robotics/NES, SEI804RT, YYJ, Amlogic S905X4) | 14 | `com.google.android.tvlauncher` | - |
| RockTek G2 Next (RT-G2 Next) | 14 | `com.google.android.apps.tv.launcherx` | - |
| RockTek GB1 | 14 | `com.google.android.apps.tv.launcherx` | - |
| RockTek GX1 (HPR3A1325_4K) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Salora SMART24TV / Hitachi 32HAK4258 (Vestel-built, Ata/Aslan, tokyo, MediaTek m5621),... | 11 | `com.google.android.tvlauncher` | needs pairing |
| SAMPO OLED-55ZW8212 (SWTV-22TW-4K, Skyworth anaheim, MediaTek), Taiwan | 11 | `com.google.android.apps.tv.launcherx` | - |
| Sankey SMART_TV (CVTE, HiSilicon Hi3751V350, 1 GB) | 12 | `com.cvte.tv.launcher.space` | - |
| Sankey SMART2KTVSE (Whale OS, SiliconPlayer am30bm) | 13 | - | - |
| SANYO ATV R2 (SCBC, Realtek RTD285O) | 9 | `com.google.android.tvlauncher` | - |
| Sber Salute TV 43" (CVTE TP.T962D4.PC756, Amlogic T962D4, at30a6, 2 GB), Russia | 13 | `ru.sberdevices.starlauncher` | - |
| Sber Salute TV 32" (CVTE TPD.MT9216.PB766, MediaTek MT9256, 1 GB), Russia | 11 | `ru.sberdevices.starlauncher` | - |
| Sber Salute TV (SaluteTV, CVTE board, Amlogic t5d, 1.5 GB), Russia | 13 | `ru.sberdevices.starlauncher` | - |
| Seleco TV39020HDA9SMART 39" (AT_SmartScreen, Toptech + Zeasn, Realtek RTK2842P), Italy | 9 | `cn.zeasn.launcher.vstoresubclient.toptech` | - |
| SEMP TCL 50P8M (Chassis R851T02, Realtek RTD2851) | 11 | `com.google.android.tvlauncher` | - |
| SHARP 2K EU Android TV (Expressluck martin, MediaTek mt5867), EU | 14 | `com.google.android.tvlauncher` | - |
| SHARP 2T-C32GH3000I (SHARP 2K Smart TV-A; Skyworth-built, beomil, MediaTek mt5867), Ind... | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| SHARP 2T-C43GH3000X (SHARP 2K Smart TV; Skyworth-built, umeda, MediaTek mt5867), Philip... | 11 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Sharp 32GF3265E (umeda, Skyworth board) | 11 | `com.google.android.apps.tv.launcherx` | - |
| SHARP AQUOS 4T-C43DL1 (AQUOS-TVJ21-2, tcve2uj, MediaTek), Japan | 11 | `com.google.android.tvlauncher` | - |
| SHARP 55GP6260E (Sharp Google TV, kaitak, MediaTek MTK9612), EU | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| SHARP 85HP5465E (Sharp Google TV, maniatika, MediaTek MT9676), EU | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Sharp AQUOS-TVE19C and TVE19A (sindang, CVTE/MStar) | 11 | `com.google.android.tvlauncher` | - |
| SHARP AQUOS TVE21F (AQUOS-TVE21F, banqiao, CVTE/MediaTek), UK | 14 | `com.google.android.tvlauncher` | - |
| SHARP AQUOS TVE23A (AQUOS-TVE23A, sandiego, CVTE/MediaTek mt5889), Denmark | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| SHARP AQUOS-TVX18 (AQUOS-TVX18, tcth2ux, MediaTek MT5891), Asia | 8.0 | `com.google.android.tvlauncher` | - |
| SHARP AQUOS-TVX19B (AQUOS-TVX19B, gangnam, MediaTek m7322), Taiwan | 11 | `com.google.android.tvlauncher` | - |
| Síragon 4K Smart TV (KTC, MediaTek MT9676, elliniko, KTC_SIRAGON_4K_24GV1), Venezuela | 14 | `com.google.android.apps.tv.launcherx` | - |
| Síragon 58DA7000 (KTC, MediaTek MT7632, zhongshan, KTC_SIRAGON_4K_SA_21V2), Venezuela | 11 | `com.google.android.tvlauncher` | - |
| Skyworth 43E6A (open_fhd, MediaTek MT5886) | 8.0 | `com.google.android.tvlauncher` | - |
| Skyworth 4K Google TV Stick (HP4609-Skyworth) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Skyworth 65A3F (7T641_A3F, MediaTek MT9633), China | - | - | - |
| Skyworth 7S60_A5 (sky8S34, 1.9 GB), China market | 8 | - | - |
| Skyworth 7T861_A23 (MediaTek MT9638), China market | 10 | - | - |
| Skyworth 7T864_H5D (MediaTek MT9638), China market | 10 | - | - |
| Skyworth 8N05 Q30 / 65Q30 (nt72671_a32, Novatek NT72671, 2 GB), China market | 8.0 | `com.tianci.movieplatform` | - |
| Skyworth / Coocaa 8R40_K5C (Realtek rtd285x, 1 GB, 32-bit), China domestic firmware | - | `com.tianci.movieplatform` | - |
| Skyworth SW-22HK NF (SW6H, MediaTek m7332) | - | `com.google.android.apps.tv.launcherx` | - |
| Skyworth SW-22SA (SW6H, MediaTek), ~1.9 GB | - | `com.google.android.apps.tv.launcherx` | - |
| Skyworth SWTV-20SA-PRO (SW4H_FF, MediaTek m7332) | 10 | `com.google.android.tvlauncher` | needs pairing |
| Skyworth SWTV-21AE (sunnyvale, MediaTek) | 14 | `com.google.android.tvlauncher` | - |
| Skyworth SWTV-22AE-FHD (umeda, MediaTek), Vietnam/Global | 14 | `com.google.android.apps.tv.launcherx` | - |
| Skyworth SWTV-22AE-FHD (umeda, MediaTek), Motorola-branded, Android 11 firmware RTM7.23... | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Skyworth SWTV-24AE-4K NF (eleonas, MediaTek mt5896), South Africa/Global | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Skyworth SWTV-24NA-4K NF (eleonas, MediaTek mt5896), US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Skyworth Xiaopai P3 (Q5001, cupid-p2), streaming box | 10 | `com.skyworthdigital.sky2dlauncherv4` | - |
| Smarttech Apollo Premium 4K (Expressluck marina, MediaTek m7332, 2 GB) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K GB (KD-75XE8596, KD-55XE9005, KD-75XE9005, KD-65XD7505, XBR-49X705D; BRA... | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA 4K GB (BRAVIA_ATV2_UC, MediaTek mt5891) | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA 4K UR2 (BRAVIA_UR2_4K, MediaTek) | 10 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA 4K UR3 / KD-55X8000H / KD-65A8 / XBR-55A8H / KD-43XH8196 / KD-65XH8096 / KJ... | 10 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA 4K VH1 (KD-55XH9096 / KD-65XH9296 / XBR-55X900H, BRAVIA_VH1, MediaTek MT589... | 12 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Sony BRAVIA 4K VH2 (KD-55X80J / XR-65A83J / XR-55X90J / XR-55X90JK, BRAVIA_VH2, MediaTe... | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K VH21 (KD-65X85K, 2022, BRAVIA_VH21, MediaTek MT5895), Australia & India | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K VH21 (XR-55A80K and XR-77A80K, 2022, BRAVIA_VH21, MediaTek mt5895), EU | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K VH21 (KD-43X80K, 2022, BRAVIA_VH21, MediaTek), Latin America | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K VH21 (XRM-65X95K, 2022, BRAVIA_VH21, MediaTek MT5895), Taiwan | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 4K VH21 (XR-65A95K, XR-55A95K, 2022, BRAVIA_VH21, MediaTek), US | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA 8 II (K-55XR8M2, BRAVIA_AE2), UK/EU | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Sony BRAVIA 9 II (K-65XR90M2, BRAVIA_AE3, MediaTek MT5838) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Sony BRAVIA XR-55A95L (A95L, 2023 QD-OLED; Android reports BRAVIA 4K AE1, BRAVIA_AE_M6L... | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Sony BRAVIA 4K AE2 (BRAVIA_AE2, MediaTek MT5897), North America and Europe | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Sony BRAVIA BF1 (BRAVIA 2 II class, BRAVIA_BF1_4K_A, MediaTek) | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Sony BRAVIA TL2 (OD0M_EA_T32, TPV-built, MediaTek), Europe | 11 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA VU1 (KD-43X7500H, KD-65X750H, BRAVIA_VU1_UC, Realtek) | 11 | `com.google.android.tvlauncher` | setupwraith grabs Home |
| Sony BRAVIA VU2 (BRAVIA_VU2, Realtek rtd2885m), India | 14 | `com.google.android.tvlauncher` | needs pairing |
| Sony BRAVIA KD-55X75K (BRAVIA_VU3_4K, Realtek rtd2885m) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Sony BRAVIA VU31 4K (BRAVIA_VU31_4K, Realtek; BRAVIA 2 K-50S20B), India | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Sony BRAVIA KD-43X8000G (2019, BRAVIA_ATV3_4K, MediaTek), APAC | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-43X80L / KD-55X80L (2023, BRAVIA_VH22, MediaTek MT5895), EU | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA KD-43X8200E (2017, BRAVIA_ATV2_PA, MediaTek), APAC | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-49X8000G (2019, BRAVIA_ATV3_4K, MediaTek), Hong Kong | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-49X8307C (2015, "BRAVIA 4K 2015", SVP-DTV15, MediaTek), EU firmware | 7.0 | `com.google.android.tvlauncher` | - |
| Sony KD-55X7500 (BRAVIA 4K GB ATV3, BRAVIA_ATV3_4K_CN), China | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-55X8000C (2015, "BRAVIA 4K 2015", SVP-DTV15, MediaTek), China firmware | 7.0 | `com.google.android.leanbacklauncher` | - |
| Sony BRAVIA KD-55X80J (2021, BRAVIA_VH2, MediaTek), China | - | - | - |
| Sony BRAVIA KD-55X8509C (2015, "BRAVIA 4K 2015", SVP-DTV15, MediaTek), EU firmware | 7.0 | `com.google.android.leanbacklauncher` | - |
| Sony BRAVIA KD-55X85J (2021, BRAVIA_VH2, MediaTek MT5895), South America | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Sony BRAVIA KD-55X9500G (BRAVIA_UR2_4K_CN), China | 10 | `com.dangbei.TVHomeLauncher` | - |
| Sony BRAVIA KD-55XE8596 (2017, "BRAVIA 4K GB", BRAVIA_ATV2_EU, MediaTek MT5891), UK | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-55XF7596 (2018, "BRAVIA 4K GB ATV3", BRAVIA_ATV3_4K_EU, MediaTek MT5891)... | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-55XF8096 (2018, "BRAVIA 4K GB ATV3", BRAVIA_ATV3_4K_EU, MediaTek MT5891)... | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KD-65X80J (2021, BRAVIA_VH2, MediaTek), India | 10 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA KD-55X82L / KD-65X82L / KD-75X82L / XR-65X90L / BRAVIA 4K VH22 (2023, BRAVI... | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Sony BRAVIA KD-65X9300D (2016, SVP-DTV15, MediaTek), Asia-Pacific | 8.0 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KDL-43W800D (2015, "BRAVIA 2015", SVP-DTV15, MediaTek), India/Pan-Asia firm... | 8.0 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KDL-43W950D (2015/2016, SVP-DTV15, MediaTek), India ("PA") firmware | 0.0 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA KDL-55W800C (2015, "BRAVIA 2015", SVP-DTV15, MediaTek), Taiwan firmware | 7.0 | `com.google.android.leanbacklauncher` | - |
| Sony BRAVIA KDL-55W805C (2015, "BRAVIA 2015", SVP-DTV15, MediaTek), EU firmware | 7.0 | `com.google.android.leanbacklauncher` | - |
| Sony BRAVIA KJ-55X9300D (2016, SVP-DTV15, MediaTek mt5890), Japan | 7.0 | `com.google.android.leanbacklauncher` | needs pairing |
| Sony BRAVIA X9000H (2020, BRAVIA_VH1_CN, MediaTek MT5895), China | 12 | - | - |
| Sony BRAVIA XBR-55X805G (2019, BRAVIA_ATV3_4K_BR, MediaTek MT5891), Brazil | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA XBR-55X850C and XBR-75X850C (2015, "BRAVIA 4K 2015", SVP-DTV15, MediaTek),... | 8.0 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA XBR-55X850D (Android model "BRAVIA 4K 2015"), firmware 6.827 | 0.0 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA XBR-65X900F (2018, BRAVIA_ATV3_4K, MediaTek MT5891), US/Canada | 9 | `com.google.android.tvlauncher` | needs pairing |
| Sony BRAVIA XBR-x805G (BRAVIA_ATV3_4K, MediaTek MT5891), Latin America | 9 | `com.google.android.tvlauncher` | - |
| Sony BRAVIA XBR-65X900E (2017, BRAVIA_ATV2) | 9 | `com.google.android.tvlauncher` | - |
| Sony XR-65A80J / XR-55A80J (OLED, 2021, BRAVIA_VH2), EU | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony XR-65X90J (2021, BRAVIA_VH2, MediaTek MT5895), China | 10 | `com.google.android.tvlauncher` | - |
| Sony XR-77A80L (77-inch OLED, 2023, BRAVIA_VH22, MediaTek), North America | 12 | `com.google.android.apps.tv.launcherx` | - |
| Sony BRAVIA XR-85X90L (2023, BRAVIA_VH22, MediaTek), China | 12 | `com.google.android.apps.tv.launcherx` | - |
| Stellamore T950S projector (Droidlogic be30a3, Amlogic txhd2) | 13 | - | - |
| Strong LEAP-S3 box (SkyworthDigital YDA, Amlogic S905Y4), Italy | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| STRONG SRT 43UD6593 (Changhong, reports AI PONT, dundas, MediaTek m7332) | 11 | `com.google.android.tvlauncher` | - |
| SunWind SUN-LED32XS305 32" (Yandex TV / YaOS, CVTE TP.MT9256.PB721, MediaTek MT9256), R... | 11 | - | - |
| Super General 55" 4K (CVTE TP.SK708D.PC821, Amlogic T972, x30a4, 1 GB), Saudi Arabia | 9 | - | - |
| Supersonic SC-4350GTV | 14 | `com.google.android.tvlauncher` | - |
| Tanix TX6S (Allwinner H616, Alice UI), streaming box | 10 | `com.oranth.tvlauncher` | streaming box (no inputs) |
| TCL 32ES570F (C06, C06_2K_GB, MStar mt5867, 939 MB), Italy | 11 | `com.google.android.tvlauncher` | - |
| TCL 32L5A (C06, model "Smart TV", 1 GB) | 11 | `com.google.android.tvlauncher` | - |
| TCL 32S334 (BeyondTV5, North America, Realtek RTD2851) | 9 | `com.google.android.tvlauncher` | - |
| TCL 32S5400A (C06, C06_2K_GB, MediaTek MT9221, 1 GB), 2023 | 11 | `com.google.android.tvlauncher` | - |
| TCL 32S5K (C06, C06_2K_GB, MediaTek MT9221, 918 MB), EU | 11 | `com.google.android.tvlauncher` | - |
| TCL 32S6200 (S65A, C06, C06_2K_GB, MediaTek MT9221), France | 11 | `com.google.android.tvlauncher` | - |
| TCL 32SF560 (TCL Fire TV, AFTSHN02, shine) | 9 | - | - |
| TCL 40S5400A (C06, C06_2K_GB, MediaTek MT9221, 1 GB) | 11 | `com.google.android.tvlauncher` | - |
| TCL 43C645 / 55C645 (Smart TV Pro, Realtek RTD2851 / R51MT05, V8-R51MT05-LF1V652); also... | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 43EP660 (Europe, BeyondTV, Realtek rtd285o, V8-R851T02-LF1V378) | 9 | `com.google.android.tvlauncher` | - |
| TCL 43P615 (Europe, BeyondTV, Realtek RTD2851, AR06) | 11 | `com.google.android.tvlauncher` | - |
| TCL 43P725 (Smart TV Pro, BeyondTV4, Realtek rtd288o), Italy | 11 | `com.google.android.tvlauncher` | - |
| TCL 43P7L, Slovakia (G10, G10_4K_GB_32BIT, Realtek RTD2875P) | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 43S434 (4-Series, C02_4K_US, BeyondTV, Realtek), US AP12 build | 9 | `com.google.android.tvlauncher` | - |
| TCL 43S450F-CA (S4 Fire TV Edition, AFTDEC012E, ginza, MediaTek), Canada | 11 | - | - |
| TCL 43S5400A (C06, C06_2K_GB, MediaTek MT9221, 1 GB) | 11 | `com.google.android.tvlauncher` | - |
| TCL 43S5K / 32V5C (G13, G13_2K_GB, MediaTek MT9221/MT5867, 1 GB), India; also a G13 uni... | 14 | `com.google.android.apps.tv.launcherx` | - |
| TCL 50C725K (Smart TV Pro, BeyondTV4/BeyondTV6, RTD2851M, Realtek rtd288o, 2 GB), AR10... | 11 | `com.google.android.tvlauncher` | - |
| TCL 50DP660 / L49C2US ("Percee TV", tcl_eu, MediaTek MT5658 / board mt5891, V8-T658T01-... | 8.0 | `com.google.android.tvlauncher` | - |
| TCL 50EP660 (France, BeyondTV, Realtek RTD2851, AP06) | 9 | `com.google.android.tvlauncher` | - |
| TCL 50EP680 (Europe, BeyondTV, Realtek rtd285o) | 11 | `com.google.android.tvlauncher` | - |
| TCL 50J7000A (Thailand, BeyondTV, Realtek RT2851 / rtd285o, AR04, V8-R851T02-LF1V674) | 11 | `com.google.android.tvlauncher` | - |
| TCL 50P615 (Greece and Türkiye, BeyondTV, Realtek RTD2851 / rtd285o, AR05) | 11 | `com.google.android.tvlauncher` | - |
| TCL 50P735 (BeyondTV4, Smart TV Pro) | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 50S434 (4-Series, C03_4K_NA, BeyondTV4, Realtek rtd288o, 2 GB), US AR02 build | 11 | `com.google.android.tvlauncher` | - |
| TCL 55A300W and 65A300W picture-frame TVs (2023-2024, G08, G08_4K_US_NF, MediaTek MT965... | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55C715 QLED (Europe, BeyondTV2, Realtek RTD2851, V8-R851T02-LF1V606); also TCL 55C7... | 9 | `com.google.android.tvlauncher` | - |
| TCL 55C725 (Smart TV Pro, BeyondTV4, G03_4K_GB, Realtek R51MT05, V8-R51MT05-LF1V620), I... | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55C745, 2023 (G08, G08_4K_GB, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55C765X1 (Smart TV Pro, G08, G08_4K_GB, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| TCL 55C7K QD-Mini LED, 2025, UK (G08, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 55C815 (2020, Europe/Denmark, BeyondTV2, Realtek rtd285o) | 11 | `com.google.android.tvlauncher` | - |
| TCL 55EP640 (Greece, BeyondTV, Realtek RTD2851 / rtd285o, AR04) | 11 | `com.google.android.tvlauncher` | - |
| TCL 55P638 (Smart TV, BeyondTV4) | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55P7K, Middle East (G10, G10_4K_GB, Realtek RTD2875P); also TCL 55C655, Italy, TCL... | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 55P8LS QD-Mini LED, Vietnam (G10, G10_4K_GB_32BIT, Realtek rtd6748) | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55Q6CX1 (Smart TV Pro, G08, G08_4K_GB, MediaTek) | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55Q7D Pro, 65Q7D Pro and 50QM8B (Smart TV Pro, G08, G08_4K_GB, MediaTek tcl9618), E... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home; streaming box (no inputs) |
| TCL 55Q9K (China, tcl_mt5879_cn) | 11 | `com.tcl.workmode` | - |
| TCL 55S450G / 55S450G-CA / 43S450G (G03_4K_US_NF_DB, BeyondTV4, AR24), US / CA | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55S470G (G10, G10_4K_US_NF, Realtek), US; also TCL 65S450G-CA, Canada (same build) | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 55S546 (5-Series, G03_4K_US, BeyondTV4, GTV93), US | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 58S571F (TCL Fire TV, AFTDEC012E, ginza, MediaTek mt5896), US | 11 | - | - |
| TCL 65C6K (Smart TV Pro, G08, G08_4K_GB, MediaTek tcl9618 / mt5896, SoC MT9689), Latin... | 14 | `com.google.android.apps.tv.launcherx` | - |
| TCL 65C725 (Smart TV Pro, BeyondTV4) | 11 | `com.google.android.tvlauncher` | - |
| TCL 65C735 (Smart TV Pro, G05, MediaTek), France; also TCL 55C728, Turkey, TCL 65C935,... | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 65C7K (Smart TV Pro, G08, G08_4K_GB, MediaTek mt5896), Brazil and Australia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL 65C7L (Smart TV Pro, G08, G08_4K_GB, MediaTek tcl9618), 2025, Australia; also TCL 5... | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL 65C8L (Smart TV Pro, G17, G17_4K_GB, MediaTek tcl9655), 2025, Australia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL 65EP640 (Finland, BeyondTV, Realtek RTD2851 / rtd285o, AP06) | 9 | `com.google.android.tvlauncher` | - |
| TCL 65EP68 (Europe, BeyondTV, Realtek RTD2851 / rtd285o, V8-R851T02-LF1V722) | 11 | `com.google.android.tvlauncher` | - |
| TCL 65MQLED80 (Smart TV Pro, G08, MediaTek tcl9618), Norway | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL 65P615 (Europe, BeyondTV, Realtek RTD2851, AP06, V8-R851T02-LF1V637) | 9 | `com.google.android.tvlauncher` | - |
| TCL 65Q550G (TCL Smart TV, Google TV 11, V8-R51MT08-LF1V095.021344) | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 65Q6 (China, 2019, sugarcane, MStar MS848) | 8.0 | `com.tcl.cyberui` | - |
| TCL 65Q650G (US Q6 2023, BeyondTV4, Realtek RTD2851 / R51MT08, V8-R51MT08-LF1V095, 2 GB) | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 65QM8L and 75QM8L (Smart TV Pro, G17, G17_4K_US, MediaTek tcl9655), 2025, US | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL 65X10 QLED (France, BeyondTV2, Realtek RTD2851, V8-R851T02-LF1V363) | 9 | `com.google.android.tvlauncher` | - |
| TCL 75A300 Pro (G08, G08_4K_GB_NF, MediaTek) | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 75P635 (Smart TV, BeyondTV4, G07), AR07 build | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL 75P8K, Europe / Nordics (G10, G10_4K_GB / C6KS, Realtek RTD2875P / rtd6748) | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 85QM7K (Smart TV Pro, G08, G08_4K_US), US firmware | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 85RM7L (G08, G08_4K_GB, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | - |
| TCL ak30a5 (China, Amlogic) | 9 | `com.tcl.cyberui` | - |
| TCL BeyondTV (India) | 9 | `com.google.android.tvlauncher` | - |
| TCL 50P8S (BeyondTV), Japan (Realtek RTD2851, V8-R851T03-LF1V153) | 9 | `com.google.android.tvlauncher` | - |
| TCL BeyondTV, Poland (Realtek RTD2851, AP03, 2 GB) | 9 | `com.google.android.tvlauncher` | - |
| TCL BeyondTV, EU/Nordic (Realtek RTD2851, V8-R851T02-LF1V606) | 9 | `com.google.android.tvlauncher` | - |
| TCL BeyondTV2, Android 11 build (AR05, Realtek rtd285o); also sold as the Hitachi CDH-L... | 11 | `com.google.android.tvlauncher` | - |
| TCL BeyondTV2 (Latin America / Brazil, Realtek RTD2851); also confirmed on a 55" unit | 9 | `com.google.android.tvlauncher` | - |
| TCL Smart TV Pro, UK Freeview Play (BeyondTV4 / BeyondTV6, Realtek rtd288o, 2 GB, AR05) | 11 | `com.google.android.tvlauncher` | - |
| TCL C635 (Smart TV Pro, BeyondTV4, Realtek rtd288o, Android 11/SDK 30), Brazil | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL C755 QD-Mini LED, 2024, Australia and UAE; C805 in Europe (G08, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 55C845X2 / 75C845X2, UK/Europe (G08_4K_GB, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL C89B 85", 2024, a local variant of the C855; also TCL 65C89K, France, TCL 55QM8B, G... | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| TCL ES560, likely 32ES560 (TCL-built UnionTV, Realtek RT2841, TCL-EU-RT2841-S1) | 9 | `com.google.android.tvlauncher` | - |
| TCL Smart TV Pro (G03, G03_4K_GB / G03_4K_US, BeyondTV4, Realtek R51MT05 / R51MT08, V8-... | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL Smart TV Pro (G05, G05_4K_US, MediaTek MT5889); also TCL 55Q750G | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 40" Smart TV (G06, MediaTek MT9221 / T221, AR2101, V8-T221T02-LF1V058), Indonesia | 11 | `com.google.android.apps.tv.launcherx` | - |
| TCL Smart TV (G06, G06_2K_US, MediaTek MT9221 / T221, AR2101, V8-T221T04-LF1V122), US f... | 11 | `com.google.android.apps.tv.launcherx` | needs pairing |
| TCL Smart TV (G07, G07_4K_GB_NF, Realtek RTD2851A, 2 GB; also sold as the TCL 55P61B) | 11 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL Smart TV Pro (G08, G08_4K_GB, MediaTek), Australian firmware | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL Smart TV Pro (G08, G08_4K_GB, MediaTek), Australian firmware | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL Smart TV Pro (G08, G08_4K_GB, MediaTek), Europe/UK firmware | 12 | `com.google.android.apps.tv.launcherx` | - |
| TCL 75T7 / 55Q77K / 55A400U (Smart TV Pro, G08, G08_4K_US, MediaTek tcl9618), US firmware | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL Smart TV Pro (G09, G09_4K_GB, Amlogic T5M, 2 GB), UK firmware, Brazil; also TCL 50P... | 12 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL 55" 4K Google TV, 2023 (G10, G10_4K_US_NF); also TCL 55P6K, Spain and TCL 43P69K, N... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL L40S66E (C06, C06_2K_GB, MediaTek MT9221, 1 GB), Argentina | 11 | `com.google.android.tvlauncher` | - |
| TCL / FFalcon China (tcl9655_cn, MediaTek MT9655 "merak", UTT2.250416.001 AU01) | 14 | `com.tcl.cyberui` | needs pairing |
| TCL 55Q10G Pro (China, tcl_mt5879_cn, MediaTek MT9952) | 11 | `com.tcl.cyberui` | - |
| TCL Q7C (Smart TV Pro, G08, G08_4K_GB, MediaTek tcl9618), European firmware | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| TCL QM6K Pro, 2025 (G08, MediaTek tcl9618) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| TCL tc8000_ay30a2 (China, Amlogic ohm, TC8000, 3.8 GB) | 11 | - | - |
| TCL UnionTV, Latin America (TCL-built like Thomson 32HE5800, Realtek RT2841); also conf... | 9 | `com.google.android.tvlauncher` | - |
| TD Systems (Changhong, redwood, DVB92TD, CH17F40S) | 14 | `com.google.android.tvlauncher` | - |
| Magyar Telekom TV box (SDMC DV8519B, Amlogic, 2 GB), Hungary | 12 | - | - |
| Tele System TS ON T2/HD (ONT2HD, SDMC, Amlogic), Italy | 11 | `com.google.android.tvlauncher` | - |
| Tesla Smart TV Q55E655GUS (Expressluck, sepolia, mt5896) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Thomson 32HE5800 (TCL-built UnionTV, Realtek RT2841), Spain | 9 | `com.google.android.tvlauncher` | - |
| Thomson 43RT1055 FA Series (SPPL-built, sauve, Realtek RTD2841A), India | 14 | `com.google.android.tvlauncher` | - |
| Thomson 65QG7C14 and 65MG7C15 (Expressluck-built, cottongreen, Thomson_4K_RATV3, Realte... | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Thomson ATV R1 (SCBC, R1, Realtek), Russia | 9 | `com.google.android.tvlauncher` | - |
| Thomson SPPL 4K Google TV (Skyworth SW6H, MediaTek, same board as `skyworth-sw-22sa/`),... | - | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Thomson T32RTL6000 (SCBC, Realtek; Android reports model `ATV R1`) | 9 | `com.google.android.tvlauncher` | - |
| TIM TIMVISION Box (Technicolor DWT765TI, Marvell Berlin), Italy | 8.0 | `timvision.launcher` | streaming box (no inputs) |
| TIM TIMVISION Box (Vantiva/Technicolor UZW4010TIM, Marvell BG4CT), Italy | 8.0 | `timvision.launcher` | streaming box (no inputs) |
| TiVo Stream 4K (SEI Robotics IPA1104HDW, SEI400TV, Amlogic S905Y2, NES) | 12 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Tornado 65UA1400E (El Araby, Skyworth-built SW4H, MediaTek m7332), Egypt | 11 | `com.google.android.tvlauncher` | - |
| Toshiba 43V35KP (hayward, huashan_emT; Hisense/CVTE board, MediaTek mt5867), EU | 11 | `com.google.android.tvlauncher` | - |
| Toshiba 55M550LP (Hisense-built, songshan, MediaTek m7632), Malaysia | - | `com.google.android.apps.tv.launcherx` | - |
| Toshiba 65UA2363DG (Vestel-built, BODRUM_Toshiba, finch, MediaTek m7332), France | 14 | `com.google.android.tvlauncher` | needs pairing |
| Toshiba (Vestel Cosmos170, yeoksam, MediaTek), Spain | 11 | `com.google.android.tvlauncher` | - |
| Toshiba Fire TV (AFTHA004, hazel) | 9 | - | - |
| Toshiba Android TV (Vestel shandao, MediaTek), UK, build RTM6.230109.207 | 11 | `com.google.android.tvlauncher` | - |
| Turbo-X 40AS60T (Vestel-built, BARTU_TurboX, menlo, MediaTek mt5867), Greece | 14 | `com.google.android.tvlauncher` | - |
| Turkcell TV+ 4K Box (SDMC DV6069Y, Amlogic), Turkey, operator streaming box | 10 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Tuvio TD43UFBCV5 / TD50UFBCV5 (Changhong AI PONT, DVB96, MediaTek m7632), Russia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Verizon Stream TV, 1st gen (WNC JS8V, Amlogic), US | 12 | `com.verizon.tv.launcher` | streaming box (no inputs) |
| Verizon Stream TV, 2nd gen (ARRIS VIP7802W, Broadcom f354), US | 14 | `com.verizon.qlv.launcher` | streaming box (no inputs) |
| Vidda C1S and C1 4K laser projectors (VIDAA_TV, device MT9669, board m7642), China JuUI | 9 | `com.jamdeo.tv.vod` | - |
| Vidda VIDAA_TV (Hisense sub-brand; device MT9653, board mt5879), China JuUI | 11 | `com.jamdeo.tv.vod` | - |
| Vidda VL7R-PRO 4K Laser Projector (MediaTek MT9655, board mt5877), China JuUI | - | - | - |
| VISIO 32" (VISIO TV / Iris 2K TV, shinagawa, MediaTek m5621) | 11 | `com.google.android.tvlauncher` | - |
| Vision 2024VISION43STV (CVTE TP.T950D4T.PB751, Amlogic T950D4, 1 GB), Europe | 13 | `com.cvte.tv.launcher.space` | - |
| Vityas Hi TV 50 (KTC/KGZN build, board m7332) | 11 | `com.kgzn.mslauncher` | - |
| Vivensis VX Smart (`HYR2B-Vivensis`, SkyworthDigital, Realtek) | 12 | - | - |
| VSTV MT9255T (MediaTek mt5862) | 9 | - | - |
| Vu 4K (HVCL, lushan, MediaTek), India | 12 | `com.google.android.apps.tv.launcherx` | - |
| Vu Premium FHD 43-inch (Smart 2K ATV4, hamamatsucho), India | 9 | `com.google.android.tvlauncher` | - |
| Vu VIBE TV (KONKA, bandra, Realtek), India | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| WALTON GSMART 2KTV | 14 | `com.google.android.apps.tv.launcherx` | - |
| Wanbo Vali 1 Pro projector (SDMC, Vali1_Pro, coorg, MediaTek mt5896), Switzerland | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| Wanbo X5 Pro projector (built-in Google TV stick: SkyworthDigital YYT, Amlogic), Australia | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home; streaming box (no inputs) |
| WiMiUS G2 projector (SDMC, coorg, MediaTek), build UKN7.260716.024 | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; streaming box (no inputs) |
| XGIMI Horizon 20 projector (XR13A, kasol) | 14 | `com.google.android.apps.tv.launcherx` | - |
| XGIMI Horizon S Pro / Halo+ / Horizon Pro projector (XK03H, xgimigalileo, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| XGIMI MoGo 2 / MoGo 2 Pro projector (MoGo, xgimiapollo, pokemon) | 11 | `com.google.android.tvlauncher` | - |
| XGIMI MoGo 3 Pro projector (G0035, altai, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| XGIMI MoGo 4 projector (WK08K, altai, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing |
| XGIMI MoGo 4 Laser projector (WK03K, altai, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| XGIMI RS10 Ultra projector (device pig_chivalrous, MediaTek m7642), China | 9 | `com.xgimi.home` | - |
| XGIMI Vibe One projector (WM03H, altai, MediaTek m7332) | 11 | `com.google.android.apps.tv.launcherx` | - |
| XGIMI Z9X projector (Product_raptor, snake_deep, G0074), China | 12 | `com.xgimi.home` | - |
| Xiaomi F2 Fire TV / Xiaomi TV F Pro 32 2026 (AFTMA2857F, L32MB-FPEU, shine) | 9 | - | - |
| Xiaomi Fire TV (AFTNE4E43F, ginzaeu) | 11 | - | - |
| Xiaomi Mi 4K Laser Projector 150" (MiProjL1, angleeUHD) | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi Mi Box 3 (MIBOX3, once), streaming box | 9 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Xiaomi Mi Box 4S Pro (MiTV-AZFP0, frozen), China | 9 | - | - |
| Xiaomi Mi Box S (MIBOX4, oneday), streaming box | 9 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Xiaomi Mi Box S 2nd gen (MiTV-AFKR0, jaws), streaming box | 11 | `com.google.android.apps.tv.launcherx` | streaming box (no inputs) |
| Xiaomi Mi Box S (MIBOX4, oneday), streaming box, Android 12 update | 12 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Xiaomi Mi TV 4A (MiTV-MOOQ1) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi Mi TV Stick, first generation 1080p (MDZ-24-AA, reports as MiTV-AESP0, aquaman,... | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi TV Box S 3rd gen (MiTV-AFMU0, twilight, Amlogic), streaming box | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home |
| Xiaomi TV Stick 4K 2nd gen (MiTV-AFMU1, twilight, adastra, Amlogic), streaming stick | 14 | `com.google.android.apps.tv.launcherx` | needs pairing; setupwraith grabs Home; streaming box (no inputs) |
| Xiaomi MiTV-ANSP0 (小米电视5 Pro 65", jobs, Amlogic), China firmware 23.6.5.3226, 4 GB RAM | - | `com.mitv.tvhome` | - |
| Xiaomi MiTV-ASTP0 (mulan, sold as L55M7-EA), China firmware 22.12.2.1630, 1.5 GB RAM | - | `com.mitv.tvhome` | - |
| Xiaomi MiTV-ASTP1 (maverick), China firmware 2.40.641.0514.cn, 1 GB RAM, 720p | - | `com.mitv.tvhome` | - |
| Xiaomi Redmi Smart TV A Pro 55"/50" 2025 Energy-saving (MiTV-ASTR0, blueplanet, Amlogic... | - | - | - |
| Xiaomi MiTV-AXFR0 (rango, Amlogic, 1 GB), India | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-AXFR1 (rango, Amlogic, 1 GB), India | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-AXFR2 (watchmen, MediaTek, 1 GB), India | 14 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi TV A Pro 32" (MiTV-AXFU0, arctictale, Amlogic) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi MiTV-AXSO0 (dangal; Mi TV 4C Pro 2019 / 4A Pro) | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-AXSO1 (dangalFHD, India) | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-AXSO2 (dangalUHD, India, 2 GB) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-AXSO2 (dangalUHD, Amlogic, India), Android 11 firmware RTT0.211201.001.1150 | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi TV Stick 4K (MiTV-AYFR0, soul, Amlogic), streaming stick | 14 | `com.google.android.tvlauncher` | streaming box (no inputs) |
| Xiaomi TV S Pro 100 Mini LED 2025 (小米电视 S Pro 100, L100MB-SP, MiTV-MFFU0, finch, MediaT... | - | `com.mitv.tvhome` | - |
| Xiaomi MiTV-MFTR0 (freeguy, MediaTek mt9653), China firmware OS2.0.23.0.RFTMATV (HyperO... | - | - | - |
| Xiaomi MiTV-MFTR0 (freeguy, MediaTek mt9653), China firmware OS3.0.101.0.UFTMATV (Hyper... | - | - | - |
| Xiaomi TV S Mini LED 75 2025 (MiTV-MOEU0, ladybird, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | setupwraith grabs Home |
| Xiaomi Mi TV (MiTV-MOOQ0, croods; includes P1 43" EU variant) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi Mi TV P1 43" (MiTV-MOOQ2, croods) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MOOR0 (venom, MediaTek) | 11 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi MiTV-MOOR2 / MOOR4 / MOOR6 (venom, MediaTek) | 11 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi MiTV-MOSR1 (hermano) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MOSR4 (irobot, MediaTek) | 11 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi MiTV-MSSP0 / Xiaomi Mi TV 4A 32 (amelie), firmware PI.5926 | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MSSP1 (nino), firmware PI.5925; also sold as Mi TV 4S | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MSSP2 (volver, MediaTek), firmware PI.4621, low-RAM | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MSSP2 (volver, MediaTek), Android 11 firmware RTT2.211214.001.933, low-RAM | 11 | `com.google.android.tvlauncher` | needs pairing |
| Xiaomi MiTV-MSSP3 (machuca, MediaTek) | 11 | `com.google.android.tvlauncher` | - |
| Xiaomi MiTV-MSSP3 (machuca, MediaTek), Android 9 firmware PI.7524 | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi TV EA Pro 55" (MiTV-MTEQ0, baymax, MediaTek), China firmware 23.6.26.4028 | - | `com.mitv.tvhome` | - |
| Xiaomi MiTV4I (magnolia, Amlogic) | 9 | `com.google.android.tvlauncher` | - |
| Xiaomi Smart Projector (C025RGN, tianshan, FORMOVIE ODM, MediaTek T32) | - | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi Smart Projector L1 Pro (C045RGN, tianshan, FORMOVIE ODM, MediaTek T32) | - | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi TV A Pro 55"/75" 2026 (MiTV-MZTU0, river, MediaTek) | 14 | `com.google.android.apps.tv.launcherx` | - |
| Xiaomi TV A43 2025 (MiTV-MOOQ1) | 11 | `com.google.android.tvlauncher` | - |
| X.Vision 50XYU765 (XYU Series, MAADIRAN; CVTE TP.MT9632.PC752, MediaTek m7332, 1.5 GB),... | 11 | `com.cvte.tv.launcher.space` | - |

_548 lists, synced from upstream at rev 1c3254d68d3f (2026-12-13). Regenerate with `node scripts/known-devices.mjs` after a sync._

## Reported by owners

TVs without a list of their own that owners have run CleanMyTV on. The table above doesn't change this
section when it's regenerated.

| Model | OS | Board | What to pick | Notes |
|---|---|---|---|---|
| Strong LEAP-NOVA stick (UHD Google TV Stick, device CXR, SkyworthDigital) | Google TV 14 | Amlogic S905X5M | a Google TV family list | Switching `launcherx` off crashes the system and the stick restarts, and the Home key opens `launcherx` whatever the Home setting says. From CleanMyTV 0.13.3 the app keeps it on here, and CleanMyTV Home comes back in front of it after a Home press ([#132](https://github.com/wingedpanther/cleanmytv/issues/132)). Don't switch `launcherx` off by hand. |
| Tuvio EcoTV1 Plus | Google TV 14 | elliniko (MediaTek MT5896) | the JVC 4K Smart TV (elliniko) list | setupwraith takes Home here: CleanMyTV 0.4.0 and later switch it off during the install. If the saved Wi-Fi belongs to setupwraith, forget and re-join it first. Pairing needs Wireless debugging ([#40](https://github.com/wingedpanther/cleanmytv/issues/40)). |

## Reporting back

Ran a list on a model not mentioned here, or something broke when a package went off?
The upstream project collects device reports (see their CONTRIBUTING for the format). A
report that survives a few days of living with the TV is what promotes an inferred family
match into a dedicated list — this table then grows by one row on the next sync.
