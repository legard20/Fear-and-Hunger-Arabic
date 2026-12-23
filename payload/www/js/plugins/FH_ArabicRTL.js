//=============================================================================
// FH_ArabicRTL.js
//=============================================================================
/*:
 * @plugindesc v0.1 Proof-of-concept Arabic RTL & contextual shaping support for Fear & Hunger (Chromium 65 / NW.js 0.29 compatible).
 * @author FH Arabic Localization Team
 *
 * @param FontChoice
 * @desc Active Arabic font family: Noto or Amiri
 * @default Noto
 *
 * @param TestMode
 * @desc Enable temporary Arabic title commands & RTL test scene (F8 on Title screen). Set to false to restore original title behavior (Izy_RemoveOption.js).
 * @default true
 *
 * @param ForceRTL
 * @desc Automatically enable RTL rendering for strings containing Arabic characters.
 * @default true
 *
 * @param LineHeightBoost
 * @desc Extra pixels added to Window_Base.lineHeight to prevent Arabic descender overlap (e.g. 4-6).
 * @default 6
 *
 * @help
 * This plugin does NOT rely on CanvasRenderingContext2D.direction = 'rtl'
 * (which is behind an experimental flag in Chromium 65 / NW.js 0.29).
 *
 * Instead it implements:
 *  - Pure-JS Arabic contextual shaping table (Presentation Forms-B + Lam-Alef)
 *    for accurate per-character reveal proportions and standalone checks.
 *  - Pure-JS BiDi tokenizer that splits Arabic words, neutral punctuation,
 *    mirrored brackets, and LTR runs (numbers / Latin phrases) in explicit
 *    reading order (R->L), preserving all RPG Maker MV escape codes.
 *  - Offscreen HarfBuzz per-run rendering + integer-slice typewriter blit
 *    for Window_Message so Arabic stays fully connected even while typing
 *    character by character, with zero black outline seams.
 *  - RTL layout support for Bitmap.prototype.drawText, drawTextEx,
 *    Window_Message, YEP_MessageCore Window_NameBox, Window_ChoiceList,
 *    Window_Base.prototype.drawItemName, and Window_ItemList.
 *
 * To disable TestMode:
 *   Change "TestMode":"true" to "TestMode":"false" for FH_ArabicRTL in
 *   www/js/plugins.js.
 *
 * To switch Arabic font:
 *   Change "FontChoice":"Amiri" to "FontChoice":"Noto" in www/js/plugins.js
 *   (or call FH_ArabicRTL.setFontChoice('Noto') at runtime).
 */

var FH_ArabicRTL = FH_ArabicRTL || {};

(function($) {
    'use strict';

    var params = PluginManager.parameters('FH_ArabicRTL');
    $.fontChoice      = String(params['FontChoice'] || 'Noto').trim();
    $.testMode        = String(params['TestMode']   || 'true').trim().toLowerCase() === 'true';
    $.forceRTL        = String(params['ForceRTL']   || 'true').trim().toLowerCase() === 'true';
    $.lineHeightBoost = Number(params['LineHeightBoost'] !== undefined ? params['LineHeightBoost'] : 6);
    if (isNaN($.lineHeightBoost)) $.lineHeightBoost = 6;

    //=========================================================================
    // Non-Destructive Language Switcher (data_ar/ + img_ar/ 71-file manifest)
    //=========================================================================
    $._imgArManifest = {
        "parallaxes/background_hexen.png": true,
        "parallaxes/title2 2.png": true,
        "pictures/book_anathomia.png": true,
        "pictures/book_memories_darkpriest.png": true,
        "pictures/book_memories_knight.png": true,
        "pictures/book_memories_mercenary.png": true,
        "pictures/book_memories_outlander.png": true,
        "pictures/choose_your_class.png": true,
        "pictures/day_1.png": true,
        "pictures/day_1_1.png": true,
        "pictures/day_2.png": true,
        "pictures/day_2_1.png": true,
        "pictures/day_3.png": true,
        "pictures/day_3_1.png": true,
        "pictures/day_4.png": true,
        "pictures/day_4_1.png": true,
        "pictures/day_5.png": true,
        "pictures/day_5_1.png": true,
        "pictures/day_6.png": true,
        "pictures/day_6_1.png": true,
        "pictures/day_7.png": true,
        "pictures/day_7_1.png": true,
        "pictures/day_text1.png": true,
        "pictures/day_text10.png": true,
        "pictures/day_text2.png": true,
        "pictures/day_text2_1.png": true,
        "pictures/day_text3.png": true,
        "pictures/day_text4.png": true,
        "pictures/day_text4_1.png": true,
        "pictures/day_text7.png": true,
        "pictures/day_text7_1.png": true,
        "pictures/day_text8.png": true,
        "pictures/day_text9.png": true,
        "pictures/day_text9_1.png": true,
        "pictures/day_text_5.png": true,
        "pictures/disclaimer.png": true,
        "pictures/disclaimer2.png": true,
        "pictures/ending_A.png": true,
        "pictures/ending_AA.png": true,
        "pictures/ending_B.png": true,
        "pictures/ending_C.png": true,
        "pictures/ending_C_2.png": true,
        "pictures/ending_D.png": true,
        "pictures/ending_S.png": true,
        "pictures/ending_S_enlightenment.png": true,
        "pictures/ending_S_happy_ending.png": true,
        "pictures/ending_S_true_god.png": true,
        "pictures/ending_S_violence.png": true,
        "pictures/ending_happy.png": true,
        "pictures/select_character.png": true,
        "pictures/text_consciousness.png": true,
        "pictures/text_darkpriest.png": true,
        "pictures/text_endingA_1.png": true,
        "pictures/text_endingA_2.png": true,
        "pictures/text_endingA_3.png": true,
        "pictures/text_endingA_4.png": true,
        "pictures/text_endingA_5.png": true,
        "pictures/text_endingA_6.png": true,
        "pictures/text_knight.png": true,
        "pictures/text_knight2.png": true,
        "pictures/text_mercenary.png": true,
        "pictures/text_mercenary2.png": true,
        "pictures/text_outlander.png": true,
        "pictures/text_outlander2.png": true,
        "pictures/text_primary_pain.png": true,
        "pictures/text_secondary_pain.png": true,
        "pictures/thankyou.png": true,
        "pictures/thankyou2.png": true,
        "system/Damage.png": true,
        "system/Loading.png": true,
        "system/exturn.png": true
    };
    $._imgArCount = 71;
    $._enteredOptionsFromTitle = false;

    function normalizeLang(val) {
        var s = String(val === undefined || val === null ? '' : val).trim().toLowerCase();
        return s === 'en' ? 'en' : 'ar';
    }

    function readSavedLanguageEarly() {
        try {
            if (typeof StorageManager !== 'undefined' && StorageManager.load) {
                var raw = StorageManager.load(-1);
                if (raw) {
                    var cfg = JSON.parse(raw);
                    if (cfg && (cfg.language === 'en' || cfg.language === 'ar')) {
                        return cfg.language;
                    }
                }
            }
        } catch (e) {
            // Ignore missing/corrupt config.rpgsave; default safely to Arabic
        }
        return 'ar';
    }

    $.language = readSavedLanguageEarly();
    $.isArabic  = function() { return $.language === 'ar'; };
    $.isEnglish = function() { return $.language === 'en'; };
    $.canSwitchLanguageLive = function() { return !!$._enteredOptionsFromTitle; };

    // Persist language in config.rpgsave (separate from game saves)
    if (typeof ConfigManager !== 'undefined') {
        ConfigManager.language = $.language;

        var _CM_makeData = ConfigManager.makeData;
        ConfigManager.makeData = function() {
            var config = _CM_makeData.call(this);
            config.language = normalizeLang(this.language);
            return config;
        };

        var _CM_applyData = ConfigManager.applyData;
        ConfigManager.applyData = function(config) {
            _CM_applyData.call(this, config);
            if (config && (config.language === 'en' || config.language === 'ar')) {
                this.language = config.language;
            } else {
                this.language = 'ar';
            }
        };
    }

    $.setLanguage = function(lang, shouldReload) {
        var next = normalizeLang(lang);
        $.language = next;
        if (typeof ConfigManager !== 'undefined') {
            ConfigManager.language = next;
            try { ConfigManager.save(); } catch (e) {}
        }
        if (shouldReload && typeof location !== 'undefined' && location.reload) {
            setTimeout(function() { location.reload(); }, 80);
        }
    };

    // Track whether Options was opened from Title Screen vs In-Game Menu
    if (typeof Scene_Title !== 'undefined') {
        var _ST_cmdOptions_lang = Scene_Title.prototype.commandOptions;
        Scene_Title.prototype.commandOptions = function() {
            $._enteredOptionsFromTitle = true;
            _ST_cmdOptions_lang.call(this);
        };
        // Ensure Options button is always present on Title (overrides Izy_RemoveOption)
        var _ST_createCmdWin_lang = Scene_Title.prototype.createCommandWindow;
        Scene_Title.prototype.createCommandWindow = function() {
            _ST_createCmdWin_lang.call(this);
            if (this._commandWindow && this._commandWindow.setHandler) {
                this._commandWindow.setHandler('options', this.commandOptions.bind(this));
            }
        };
    }
    if (typeof Scene_Menu !== 'undefined') {
        var _SM_cmdOptions_lang = Scene_Menu.prototype.commandOptions;
        Scene_Menu.prototype.commandOptions = function() {
            $._enteredOptionsFromTitle = false;
            _SM_cmdOptions_lang.call(this);
        };
    }
    if (typeof Window_TitleCommand !== 'undefined') {
        var _WTC_makeCmd_lang = Window_TitleCommand.prototype.makeCommandList;
        Window_TitleCommand.prototype.makeCommandList = function() {
            if ($.isArabic()) {
                this.addCommand('لعبة جديدة', 'newGame');
                this.addCommand('متابعة', 'continue', this.isContinueEnabled());
                this.addCommand('خيارات', 'options');
            } else {
                _WTC_makeCmd_lang.call(this);
                if (this.findSymbol('options') < 0) {
                    this.addCommand(TextManager.options || 'Options', 'options');
                }
            }
        };
        var _WTC_align_lang = Window_TitleCommand.prototype.itemTextAlign;
        Window_TitleCommand.prototype.itemTextAlign = function() {
            return $.isArabic() ? 'center' : (_WTC_align_lang ? _WTC_align_lang.call(this) : 'left');
        };
    }

    // Inject Language / اللغة option into Window_Options (YEP_OptionsCore compatible)
    if (typeof Window_Options !== 'undefined') {
        var LANG_SYM = 'fhLanguage';

        function toggleLanguageFromOptions(win) {
            if (!$.canSwitchLanguageLive()) {
                SoundManager.playBuzzer();
                if (win._helpWindow) {
                    var msg = $.isArabic()
                        ? 'التغيير متاح من القائمة الرئيسية فقط حتى لا يُفقد التقدّم غير المحفوظ.'
                        : 'Change language from the Title Screen to avoid losing unsaved progress.';
                    win._helpWindow.setText(msg);
                }
                return;
            }
            SoundManager.playCursor();
            var next = ($.isArabic() ? 'en' : 'ar');
            $.setLanguage(next, true);
        }

        var _WO_makeCommandList_lang = Window_Options.prototype.makeCommandList;
        Window_Options.prototype.makeCommandList = function() {
            _WO_makeCommandList_lang.call(this);
            if (!this._symbolData) this._symbolData = {};
            var exists = false;
            for (var i = 0; i < this._list.length; i++) {
                if (this._list[i].symbol === LANG_SYM) { exists = true; break; }
            }
            if (!exists) {
                var label = $.isArabic() ? 'اللغة / Language' : 'Language / اللغة';
                var helpText = $.canSwitchLanguageLive()
                    ? ($.isArabic()
                        ? 'تبديل لغة اللعبة (تُحفظ الإعدادات وتُعاد تهيئة اللعبة).'
                        : 'Switch game language (saves config and reloads cleanly).')
                    : ($.isArabic()
                        ? 'التغيير متاح من القائمة الرئيسية فقط حتى لا يُفقد التقدّم غير المحفوظ.'
                        : 'Change language from the Title Screen to avoid losing unsaved progress.');
                this._symbolData[LANG_SYM] = {
                    DrawItemCode: '""',
                    ProcessOkCode: '""',
                    CursorLeftCode: '""',
                    CursorRightCode: '""',
                    HelpDesc: JSON.stringify(helpText)
                };
                // Insert at the top of Options so it is immediately visible
                this._list.unshift({ name: label, symbol: LANG_SYM, enabled: true, ext: null });
            }
        };

        var _WO_drawItem_lang = Window_Options.prototype.drawItem;
        Window_Options.prototype.drawItem = function(index) {
            if (this.commandSymbol(index) === LANG_SYM) {
                var rect = this.itemRectForText(index);
                var statusWidth = Math.max(this.statusWidth(), 220);
                var titleWidth = Math.max(100, rect.width - statusWidth);
                var canLive = $.canSwitchLanguageLive();
                var valText = $.isArabic()
                    ? (canLive ? 'العربية' : 'العربية (القائمة)')
                    : (canLive ? 'English' : 'English (Title only)');
                this.resetTextColor();
                this.changePaintOpacity(canLive);
                if ($.isArabic()) {
                    this.drawText(this.commandName(index), rect.x + statusWidth, rect.y, titleWidth, 'right');
                    this.drawText(valText, rect.x, rect.y, statusWidth, 'center');
                } else {
                    this.drawText(this.commandName(index), rect.x, rect.y, titleWidth, 'left');
                    this.drawText(valText, rect.x + titleWidth, rect.y, statusWidth, 'center');
                }
                this.changePaintOpacity(true);
                return;
            }
            _WO_drawItem_lang.call(this, index);
        };

        var _WO_processOk_lang = Window_Options.prototype.processOk;
        Window_Options.prototype.processOk = function() {
            if (this.commandSymbol(this.index()) === LANG_SYM) {
                toggleLanguageFromOptions(this);
                return;
            }
            _WO_processOk_lang.call(this);
        };

        var _WO_cursorLeft_lang = Window_Options.prototype.cursorLeft;
        Window_Options.prototype.cursorLeft = function(wrap) {
            if (this.commandSymbol(this.index()) === LANG_SYM) {
                toggleLanguageFromOptions(this);
                return;
            }
            _WO_cursorLeft_lang.call(this, wrap);
        };

        var _WO_cursorRight_lang = Window_Options.prototype.cursorRight;
        Window_Options.prototype.cursorRight = function(wrap) {
            if (this.commandSymbol(this.index()) === LANG_SYM) {
                toggleLanguageFromOptions(this);
                return;
            }
            _WO_cursorRight_lang.call(this, wrap);
        };
    }


    function restoreEnglishPluginParams() {
        try {
            // 1. PluginManager._parameters (FilterController reads dynamically!)
            if (typeof PluginManager !== 'undefined' && PluginManager._parameters) {
                if (PluginManager._parameters['filtercontroller']) {
                    PluginManager._parameters['filtercontroller']['enabledAll-Text'] = "Filter Effects";
                }
                if (PluginManager._parameters['galv_bustmenu']) {
                    PluginManager._parameters['galv_bustmenu']['Exp Text'] = "Hunger";
                }
            }
            // 2. GALV_BustMenu runtime label ('Hunger')
            if (typeof Galv !== 'undefined' && Galv.BM) {
                Galv.BM.xpLabel = "Hunger";
            }
            // 3. YEP_MainMenuManager ('Synthesis' instead of 'تصنيع')
            if (typeof Yanfly !== 'undefined' && Yanfly.MMM && Yanfly.MMM.Name) {
                Yanfly.MMM.Name[12] = "'Synthesis'";
            }
            // 4. YEP_OptionsCore (directly populate Yanfly.Param.OptionsCategories —
            //    global Yanfly.Parameters is overwritten by later YEP plugins!)
            if (typeof Yanfly !== 'undefined' && Yanfly.Param) {
                Yanfly.Param.OptionsAllCmd = "All";
                Yanfly.Param.OptionsAllCmdHelp = "\"A list of all of the game's settings.\"";
                Yanfly.Param.OptionsExitCmd = "Exit";
                Yanfly.Param.OptionsExitCmdHelp = "\"Exit the Settings Menu.\"";
                var _rawCats = JSON.parse("[\"{\\\"Name\\\":\\\"General\\\",\\\"---Settings---\\\":\\\"\\\",\\\"HelpDesc\\\":\\\"\\\\\\\"General settings that alter the way the game behaves.\\\\\\\"\\\",\\\"OptionsList\\\":\\\"[\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Command Remember\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Game remembers the last command selected during battle.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"commandRemember\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsOnOff(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, !value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, true);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, false);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = false;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Filter Effects\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Enable or disable the Filter Effects.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"filterEffects\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsOnOff(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, !value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar catalyst = $gameSwitches.value(3520);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (catalyst) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n $gameSwitches.setValue(3520, false);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n $gameSwitches.setValue(3520, true);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, true);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n$gameSwitches.setValue(3520, true);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, false);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n$gameSwitches.setValue(3520, false);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = false;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Message Speed\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Changes the speed text is displayed during messages.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"messageSpeed\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = Imported.YEP_X_MessageSpeedOpt;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = ((value) / 10).clamp(0, 1);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 10) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  var gaugeColor1 = this.textColor(14);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  var gaugeColor2 = this.textColor(6);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  var gaugeColor1 = this.textColor(20);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  var gaugeColor2 = this.textColor(21);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += 1;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 11) value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 11);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += 1;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 11);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= 1;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 11);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"none\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\"]\\\"}\",\"{\\\"Name\\\":\\\"Audio\\\",\\\"---Settings---\\\":\\\"\\\",\\\"HelpDesc\\\":\\\"\\\\\\\"Adjust the audio settings for the game.\\\\\\\"\\\",\\\"OptionsList\\\":\\\"[\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Master Volume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Adjusts the overall volume of the game.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"masterVolume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = value / 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor1 = this.textColor(22);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor2 = this.textColor(23);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 100) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var value = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value !== undefined) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = Number(value).clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"BGM Volume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Adjusts the volume of the background music.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"bgmVolume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = value / 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor1 = this.textColor(30);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor2 = this.textColor(31);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 100) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var value = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value !== undefined) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = Number(value).clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"BGS Volume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Adjusts the volume of the background sound effects.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"bgsVolume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = value / 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor1 = this.textColor(30);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor2 = this.textColor(31);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 100) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var value = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value !== undefined) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = Number(value).clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"ME Volume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Adjusts the volume of the melody effects\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nsuch as fanfares.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"meVolume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = value / 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor1 = this.textColor(30);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor2 = this.textColor(31);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 100) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var value = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value !== undefined) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = Number(value).clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"SE Volume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Adjusts the volume of the sound effects.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"seVolume\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar rate = value / 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor1 = this.textColor(30);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar gaugeColor2 = this.textColor(31);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsGauge(index, rate, gaugeColor1, gaugeColor2);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawText(this.statusText(index), titleWidth, rect.y, statusWidth, 'center');\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value > 100) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  value = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue += this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var index = this.index();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar symbol = this.commandSymbol(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar value = this.getConfigValue(symbol);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue -= this.volumeOffset();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvalue = value.clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changeValue(symbol, value);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"config[symbol] = ConfigManager[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var value = config[symbol];\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nif (value !== undefined) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = Number(value).clamp(0, 100);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  ConfigManager[symbol] = 100;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"none\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\"]\\\"}\",\"{\\\"Name\\\":\\\"Controls\\\",\\\"---Settings---\\\":\\\"\\\",\\\"HelpDesc\\\":\\\"\\\\\\\"Change the way you can control the game.\\\\\\\"\\\",\\\"OptionsList\\\":\\\"[\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Gamepad Config\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Configure the game's gamepad settings.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"gamepadConfig\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"if (Imported.GamepadConfig && Input.isControllerConnected()) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  show = !Utils.isMobileDevice();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  show = false;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.playOkSound();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nSceneManager.push(Scene_GamepadConfig);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"Keyboard Config\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"Configure the game's keyboard settings.\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"keyConfig\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"if (Imported.YEP_KeyboardConfig) {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  show = !Utils.isMobileDevice();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n} else {\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n  show = false;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\n}\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"var rect = this.itemRectForText(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar statusWidth = this.statusWidth();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nvar titleWidth = rect.width - statusWidth;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.resetTextColor();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.changePaintOpacity(this.isCommandEnabled(index));\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nthis.drawOptionsName(index);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.playOkSound();\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\nSceneManager.push(Scene_KeyConfig);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\",\\\\\\\"{\\\\\\\\\\\\\\\"Name\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Settings---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"HelpDesc\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\" \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Symbol\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"none\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ShowHide\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"show = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Enable\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"enabled = true;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"Ext\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"ext = 0;\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"---Functions---\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"MakeCommandCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"this.addCommand(name, symbol, enabled, ext);\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DrawItemCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"ProcessOkCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorRightCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"CursorLeftCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"DefaultConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"SaveConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\",\\\\\\\\\\\\\\\"LoadConfigCode\\\\\\\\\\\\\\\":\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\\"\\\\\\\\\\\\\\\"}\\\\\\\"]\\\"}\"]");
                var _parsedCats = [];
                for (var _ci = 0; _ci < _rawCats.length; _ci++) {
                    var _cat = JSON.parse(_rawCats[_ci]);
                    var _olist = JSON.parse(_cat['OptionsList']);
                    for (var _oi = 0; _oi < _olist.length; _oi++) {
                        _olist[_oi] = JSON.parse(_olist[_oi]);
                    }
                    _cat['OptionsList'] = _olist;
                    _parsedCats.push(_cat);
                }
                Yanfly.Param.OptionsCategories = _parsedCats;
            }
            // 5. YEP_KeyboardConfig / YEP_ItemSynthesis / YEP_BattleEngineCore / YEP_StatusMenuCore
            if (typeof Yanfly !== 'undefined' && Yanfly.Param) {
                var P = Yanfly.Param;
                P.KeyConfigName = "Keyboard Config";
                P.KeyConfigCancelTx = "Cancel";
                P.KeyConfigClearTx = "Clear";
                P.KeyConfigDefaultHelp = "Reverts your keyboard setting to the default setup.";
                P.KeyConfigDownTx = "Move ▼ Down";
                P.KeyConfigEscTx = "Cancel / Menu";
                P.KeyConfigFinishHelp = "Are you done configuring your keyboard?";
                P.KeyConfigKeyHelp = "Change the configuration of this key?";
                P.ISAmountText = "Quantity";
                P.ISArmorCmd = "Craft Armor";
                P.ISCraftedArmors = "Crafted Armors";
                P.ISCraftedItems = "Crafted Items";
                P.ISCraftedWeapons = "Crafted Weapons";
                P.ISFinishCmd = "Finish";
                P.ISIngredientsList = "Ingredients";
                P.ISItemCmd = "Craft Item";
                P.ISWeaponCmd = "Craft Weapon";
                P.ISSynthCmd = "Synthesis";
                P.BECHelpAllTx = "All %1";
                P.BECHelpAlliesTx = "Allies";
                P.BECHelpAllyTx = "Ally";
                P.BECHelpEnemiesTx = "Enemies";
                P.BECHelpEnemyTx = "Enemy";
                P.BECHelpRandTx = "%2 Random %1";
                P.BECHelpUserTx = "User";
                P.StatusAttributes = "Attributes";
                P.StatusElements = "Elements";
                P.StatusExpText = "Experience";
                P.StatusGeneral = "General";
                P.StatusGraphText = "Parameter Graph";
                P.StatusParameters = "Parameters";
                P.StatusParamText = "Parameters";
                P.StatusStates = "States";
            }
            // 6. Olivia_OctoBattle victory strings
            if (typeof Olivia !== 'undefined' && Olivia.OctoBattle && Olivia.OctoBattle.VictoryScreen) {
                var VS = Olivia.OctoBattle.VictoryScreen;
                VS.TextItems = "Items Obtained";
                VS.TextVictory = "Victory!";
                VS.ContinueText = "Press \\c[27]Z\\c[0] or \\c[27]X\\c[0] to continue";
                VS.LevelUpText = "Level Up!";
            }
        } catch (e) {
            console.error('FH_ArabicRTL restoreEnglishPluginParams error:', e);
        }
    }
    // In ENGLISH mode: restore stock English plugin params & keep 100% stock data/, img/, LTR!
    if ($.isEnglish()) {
        $.forceRTL = false;
        restoreEnglishPluginParams();
        return;
    }

    // In ARABIC mode: redirect data_ar/ (fallback data/) & img_ar/ (71 plain PNGs)
    if (typeof DataManager !== 'undefined' && DataManager.loadDataFile) {
        var _DM_loadDataFile_ar = DataManager.loadDataFile;
        DataManager.loadDataFile = function(name, src) {
            var xhr = new XMLHttpRequest();
            var arUrl = 'data_ar/' + src;
            var fallback = function() {
                _DM_loadDataFile_ar.call(DataManager, name, src);
            };
            xhr.open('GET', arUrl);
            xhr.overrideMimeType('application/json');
            xhr.onload = function() {
                if (xhr.status < 400 && xhr.responseText) {
                    try {
                        window[name] = JSON.parse(xhr.responseText);
                        DataManager.onLoad(window[name]);
                    } catch (e) {
                        console.error('FH_ArabicRTL JSON parse error in ' + arUrl, e);
                        fallback();
                    }
                } else {
                    fallback();
                }
            };
            xhr.onerror = fallback;
            window[name] = null;
            xhr.send();
        };
    }

    // Bypass RPG Maker MV Decrypter STRICTLY for plain PNGs served from img_ar/
    if (typeof Decrypter !== 'undefined' && Decrypter.checkImgIgnore) {
        var _Dec_checkImgIgnore_ar = Decrypter.checkImgIgnore;
        Decrypter.checkImgIgnore = function(url) {
            if (typeof url === 'string' && (url.indexOf('img_ar/') === 0 || url.indexOf('/img_ar/') >= 0)) {
                return true;
            }
            return _Dec_checkImgIgnore_ar.call(this, url);
        };
    }

    function maybeRedirectImgFolder(folder, filename) {
        if (!filename || typeof folder !== 'string') return folder;
        if (folder.indexOf('img/') !== 0) return folder;
        var decoded = filename;
        try { decoded = decodeURIComponent(filename); } catch (e) {}
        var sub = folder.slice(4); // e.g. 'pictures/', 'system/', 'parallaxes/'
        var rel = sub + decoded + '.png';
        if ($._imgArManifest[rel]) {
            return 'img_ar/' + sub;
        }
        return folder;
    }
    $._resolveImgFolder = maybeRedirectImgFolder;

    if (typeof ImageManager !== 'undefined') {
        var _IM_loadBitmap_ar = ImageManager.loadBitmap;
        ImageManager.loadBitmap = function(folder, filename, hue, smooth) {
            var targetFolder = maybeRedirectImgFolder(folder, filename);
            return _IM_loadBitmap_ar.call(this, targetFolder, filename, hue, smooth);
        };
        var _IM_reserveBitmap_ar = ImageManager.reserveBitmap;
        ImageManager.reserveBitmap = function(folder, filename, hue, smooth, reservationId) {
            var targetFolder = maybeRedirectImgFolder(folder, filename);
            return _IM_reserveBitmap_ar.call(this, targetFolder, filename, hue, smooth, reservationId);
        };
        var _IM_requestBitmap_ar = ImageManager.requestBitmap;
        ImageManager.requestBitmap = function(folder, filename, hue, smooth) {
            var targetFolder = maybeRedirectImgFolder(folder, filename);
            return _IM_requestBitmap_ar.call(this, targetFolder, filename, hue, smooth);
        };
    }
    //=========================================================================

    $.activeFontFamily = function() {
        return $.fontChoice.toLowerCase() === 'amiri' ? 'GameFontAmiri' : 'GameFont';
    };

    $.setFontChoice = function(choice) {
        $.fontChoice = String(choice || 'Noto').trim();
    };

    //-------------------------------------------------------------------------
    // Character classification helpers
    //-------------------------------------------------------------------------
    var ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    var ARABIC_LETTER_RE = /[\u0621-\u064A\u066E-\u06D3\u06D5\u06EE-\u06EF\u06FA-\u06FC\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
    var HARAKAT_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E8\u06EA-\u06ED]/;
    var LTR_CHAR_RE = /[A-Za-z0-9\u00C0-\u024F\u1E00-\u1EFF]/;

    function hasArabic(text) {
        if (!$.forceRTL || text === null || text === undefined) return false;
        return ARABIC_RE.test(String(text));
    }
    $.hasArabic = hasArabic;

    //-------------------------------------------------------------------------
    // Pure-JS Arabic Contextual Shaper (Presentation Forms-B + Lam-Alef)
    // Used for accurate character-advance weighting during typewriter reveal
    // and exported on FH_ArabicRTL.shapeArabic.
    // Tuple: [isolated, final, initial, medial]
    //-------------------------------------------------------------------------
    var ARABIC_FORMS = {
        0x0621: [0xFE80, 0xFE80, 0xFE80, 0xFE80], // hamza
        0x0622: [0xFE81, 0xFE82, 0xFE81, 0xFE82], // alef madda
        0x0623: [0xFE83, 0xFE84, 0xFE83, 0xFE84], // alef hamza above
        0x0624: [0xFE85, 0xFE86, 0xFE85, 0xFE86], // waw hamza
        0x0625: [0xFE87, 0xFE88, 0xFE87, 0xFE88], // alef hamza below
        0x0626: [0xFE89, 0xFE8A, 0xFE8B, 0xFE8C], // yeh hamza
        0x0627: [0xFE8D, 0xFE8E, 0xFE8D, 0xFE8E], // alef
        0x0628: [0xFE8F, 0xFE90, 0xFE91, 0xFE92], // beh
        0x0629: [0xFE93, 0xFE94, 0xFE93, 0xFE94], // teh marbuta
        0x062A: [0xFE95, 0xFE96, 0xFE97, 0xFE98], // teh
        0x062B: [0xFE99, 0xFE9A, 0xFE9B, 0xFE9C], // theh
        0x062C: [0xFE9D, 0xFE9E, 0xFE9F, 0xFEA0], // jeem
        0x062D: [0xFEA1, 0xFEA2, 0xFEA3, 0xFEA4], // hah
        0x062E: [0xFEA5, 0xFEA6, 0xFEA7, 0xFEA8], // khah
        0x062F: [0xFEA9, 0xFEAA, 0xFEA9, 0xFEAA], // dal
        0x0630: [0xFEAB, 0xFEAC, 0xFEAB, 0xFEAC], // thal
        0x0631: [0xFEAD, 0xFEAE, 0xFEAD, 0xFEAE], // reh
        0x0632: [0xFEAF, 0xFEB0, 0xFEAF, 0xFEB0], // zain
        0x0633: [0xFEB1, 0xFEB2, 0xFEB3, 0xFEB4], // seen
        0x0634: [0xFEB5, 0xFEB6, 0xFEB7, 0xFEB8], // sheen
        0x0635: [0xFEB9, 0xFEBA, 0xFEBB, 0xFEBC], // sad
        0x0636: [0xFEBD, 0xFEBE, 0xFEBF, 0xFEC0], // dad
        0x0637: [0xFEC1, 0xFEC2, 0xFEC3, 0xFEC4], // tah
        0x0638: [0xFEC5, 0xFEC6, 0xFEC7, 0xFEC8], // zah
        0x0639: [0xFEC9, 0xFECA, 0xFECB, 0xFECC], // ain
        0x063A: [0xFECD, 0xFECE, 0xFECF, 0xFED0], // ghain
        0x0640: [0x0640, 0x0640, 0x0640, 0x0640], // tatweel
        0x0641: [0xFED1, 0xFED2, 0xFED3, 0xFED4], // feh
        0x0642: [0xFED5, 0xFED6, 0xFED7, 0xFED8], // qaf
        0x0643: [0xFED9, 0xFEDA, 0xFEDB, 0xFEDC], // kaf
        0x0644: [0xFEDD, 0xFEDE, 0xFEDF, 0xFEE0], // lam
        0x0645: [0xFEE1, 0xFEE2, 0xFEE3, 0xFEE4], // meem
        0x0646: [0xFEE5, 0xFEE6, 0xFEE7, 0xFEE8], // noon
        0x0647: [0xFEE9, 0xFEEA, 0xFEEB, 0xFEEC], // heh
        0x0648: [0xFEED, 0xFEEE, 0xFEED, 0xFEEE], // waw
        0x0649: [0xFEEF, 0xFEF0, 0xFEEF, 0xFEF0], // alef maksura
        0x064A: [0xFEF1, 0xFEF2, 0xFEF3, 0xFEF4], // yeh
        0x0671: [0xFB50, 0xFB51, 0xFB50, 0xFB51]  // alef wasla
    };

    var NON_JOIN_LEFT = {
        0x0621: true, 0x0622: true, 0x0623: true, 0x0624: true,
        0x0625: true, 0x0627: true, 0x0629: true, 0x062F: true,
        0x0630: true, 0x0631: true, 0x0632: true, 0x0648: true,
        0x0649: true, 0x0671: true
    };

    var LAM_ALEF = {
        0x0622: [0xFEF5, 0xFEF6],
        0x0623: [0xFEF7, 0xFEF8],
        0x0625: [0xFEF9, 0xFEFA],
        0x0627: [0xFEFB, 0xFEFC]
    };

    function isTransparent(code) {
        return (code >= 0x0610 && code <= 0x061A) ||
               (code >= 0x064B && code <= 0x065F) ||
               code === 0x0670 ||
               (code >= 0x06D6 && code <= 0x06DC) ||
               (code >= 0x06DF && code <= 0x06E4) ||
               code === 0x06E7 || code === 0x06E8 ||
               (code >= 0x06EA && code <= 0x06ED);
    }

    function prevBaseCode(str, idx) {
        for (var i = idx - 1; i >= 0; i--) {
            var c = str.charCodeAt(i);
            if (!isTransparent(c)) return c;
        }
        return -1;
    }

    function nextBaseIndex(str, idx) {
        for (var i = idx + 1; i < str.length; i++) {
            var c = str.charCodeAt(i);
            if (!isTransparent(c)) return i;
        }
        return -1;
    }

    function shapeArabic(str) {
        var out = '';
        for (var i = 0; i < str.length; i++) {
            var code = str.charCodeAt(i);
            if (isTransparent(code)) {
                out += str[i];
                continue;
            }
            var form = ARABIC_FORMS[code];
            if (!form) {
                out += str[i];
                continue;
            }
            var pCode = prevBaseCode(str, i);
            var nIdx  = nextBaseIndex(str, i);
            var nCode = nIdx >= 0 ? str.charCodeAt(nIdx) : -1;

            var canJoinPrev = !!(pCode >= 0 && ARABIC_FORMS[pCode] && !NON_JOIN_LEFT[pCode]);
            var canJoinNext = !!(nCode >= 0 && ARABIC_FORMS[nCode] && !NON_JOIN_LEFT[code]);

            // Lam-Alef ligature
            if (code === 0x0644 && nIdx >= 0 && LAM_ALEF[nCode]) {
                out += String.fromCharCode(LAM_ALEF[nCode][canJoinPrev ? 1 : 0]);
                // Keep any harakat between lam and alef
                for (var h = i + 1; h < nIdx; h++) out += str[h];
                i = nIdx;
                continue;
            }

            if (code === 0x0621) {
                out += String.fromCharCode(form[0]);
            } else if (canJoinPrev && canJoinNext) {
                out += String.fromCharCode(form[3]);
            } else if (canJoinPrev) {
                out += String.fromCharCode(form[1]);
            } else if (canJoinNext) {
                out += String.fromCharCode(form[2]);
            } else {
                out += String.fromCharCode(form[0]);
            }
        }
        return out;
    }
    $.shapeArabic = shapeArabic;

    var MIRROR_BRACKETS = {
        '(': ')', ')': '(',
        '[': ']', ']': '[',
        '{': '}', '}': '{',
        '<': '>', '>': '<',
        '\u00AB': '\u00BB', '\u00BB': '\u00AB'
    };

    //-------------------------------------------------------------------------
    // BiDi Reading-Order Tokenizer (RTL base paragraph)
    // Produces tokens in logical R->L reading order:
    //   { kind: 'run', dir: 'rtl' | 'ltr' | 'space' | 'punct', text: '...' }
    //
    // Why word-by-word for RTL?
    // In Chromium 65 detached canvases (LTR paragraph direction), placing
    // each pure Arabic word and space/punctuation token explicitly R->L
    // guarantees 100% HarfBuzz cursive shaping inside every word AND 100%
    // deterministic placement of spaces, commas, periods, numbers & Latin!
    //-------------------------------------------------------------------------
    function splitBidiTokens(str) {
        var tokens = [];
        var i = 0;
        var len = str.length;

        function isArabicWordChar(ch) {
            return ARABIC_LETTER_RE.test(ch) || HARAKAT_RE.test(ch) || ch === '\u0640';
        }
        function isSpace(ch) {
            return ch === ' ' || ch === '\t';
        }
        function isLtrAtomStart(ch) {
            return LTR_CHAR_RE.test(ch);
        }
        function isLtrBridge(ch, nextCh) {
            // Keep apostrophes, hyphens, slashes, dots inside numbers/words,
            // and ampersands/single spaces between consecutive LTR words
            // (e.g., Ma'habre, Fear & Hunger, 12.5%, 2026-12-22)
            if (ch === "'" || ch === '\u2019' || ch === '-' || ch === '_' || ch === '/') {
                return nextCh && LTR_CHAR_RE.test(nextCh);
            }
            if (ch === '.' || ch === ',') {
                return nextCh && /[0-9]/.test(nextCh);
            }
            return false;
        }

        while (i < len) {
            var ch = str[i];

            if (isSpace(ch)) {
                var sp = '';
                while (i < len && isSpace(str[i])) sp += str[i++];
                tokens.push({ kind: 'run', dir: 'space', text: sp });
                continue;
            }

            if (isArabicWordChar(ch)) {
                var ar = '';
                while (i < len && isArabicWordChar(str[i])) ar += str[i++];
                tokens.push({ kind: 'run', dir: 'rtl', text: ar });
                continue;
            }

            if (isLtrAtomStart(ch)) {
                var ltr = '';
                while (i < len) {
                    var c = str[i];
                    if (LTR_CHAR_RE.test(c) || c === '%' || c === '+' || c === '×') {
                        if (c === '×' && i + 1 < len && !/[0-9]/.test(str[i + 1])) break;
                        ltr += str[i++];
                        continue;
                    }
                    if (isLtrBridge(c, str[i + 1])) {
                        ltr += str[i++];
                        continue;
                    }
                    // Trailing possessive apostrophe (e.g., Prisoners')
                    if ((c === "'" || c === '\u2019') && ltr.length > 0 && /[sS]$/.test(ltr) &&
                        (i + 1 >= len || !ARABIC_LETTER_RE.test(str[i + 1]))) {
                        ltr += str[i++];
                        continue;
                    }
                    // Parenthesized pure-LTR group directly attached to LTR phrase (e.g., "Fear & Hunger (v1.4.1)")
                    if (c === '(') {
                        var closeIdx = str.indexOf(')', i + 1);
                        if (closeIdx > i + 1) {
                            var inner = str.slice(i + 1, closeIdx);
                            if (!ARABIC_RE.test(inner) && LTR_CHAR_RE.test(inner)) {
                                ltr += str.slice(i, closeIdx + 1);
                                i = closeIdx + 1;
                                continue;
                            }
                        }
                    }
                    // Lookahead across spaces for "& Word", "Word", or "(LTR)" (e.g., "Fear & Hunger (v1.4.1)")
                    if (isSpace(c)) {
                        var j = i;
                        while (j < len && isSpace(str[j])) j++;
                        if (j < len && LTR_CHAR_RE.test(str[j])) {
                            ltr += str.slice(i, j);
                            i = j;
                            continue;
                        }
                        if (j < len && str[j] === '&') {
                            var k = j + 1;
                            while (k < len && isSpace(str[k])) k++;
                            if (k < len && LTR_CHAR_RE.test(str[k])) {
                                ltr += str.slice(i, k);
                                i = k;
                                continue;
                            }
                        }
                        if (j < len && str[j] === '(') {
                            var closeIdx2 = str.indexOf(')', j + 1);
                            if (closeIdx2 > j + 1) {
                                var inner2 = str.slice(j + 1, closeIdx2);
                                if (!ARABIC_RE.test(inner2) && LTR_CHAR_RE.test(inner2)) {
                                    ltr += str.slice(i, closeIdx2 + 1);
                                    i = closeIdx2 + 1;
                                    continue;
                                }
                            }
                        }
                    }
                    break;
                }
                tokens.push({ kind: 'run', dir: 'ltr', text: ltr });
                continue;
            }

            // Punctuation / symbols (mirror paired brackets in RTL context)
            var p = MIRROR_BRACKETS[ch] || ch;
            i++;
            tokens.push({ kind: 'run', dir: 'punct', text: p });
        }

        return tokens;
    }
    $.splitBidiTokens = splitBidiTokens;

    //-------------------------------------------------------------------------
    // Preload both Arabic @font-face rules during Scene_Boot so lazy
    // unicode-range fonts are guaranteed loaded before frame 1.
    //-------------------------------------------------------------------------
    var _fontsPreloaded = false;
    var _fontsReady = false;
    var _fontPreloadStart = 0;

    function triggerArabicFontPreload() {
        if (_fontsPreloaded) return;
        _fontsPreloaded = true;
        _fontPreloadStart = Date.now();
        if (document.fonts && document.fonts.load) {
            var sample = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي الآلهة لا 125 Ma\'habre Oldegård Francóis';
            Promise.all([
                document.fonts.load('28px "GameFont"', sample),
                document.fonts.load('28px "GameFontAmiri"', sample)
            ]).then(function() {
                _fontsReady = true;
            }).catch(function() {
                _fontsReady = true;
            });
        } else {
            _fontsReady = true;
        }
    }

    var _Scene_Boot_isReady = Scene_Boot.prototype.isReady;
    Scene_Boot.prototype.isReady = function() {
        triggerArabicFontPreload();
        if (!_fontsReady && Date.now() - _fontPreloadStart < 3000) {
            return false;
        }
        return _Scene_Boot_isReady.call(this);
    };

    //-------------------------------------------------------------------------
    // Font family switcher & lineHeight boost (hooks Window_Base & YEP_MessageCore)
    //-------------------------------------------------------------------------
    var _Window_Base_standardFontFace = Window_Base.prototype.standardFontFace;
    Window_Base.prototype.standardFontFace = function() {
        var f = _Window_Base_standardFontFace.call(this);
        if (f === 'GameFont' || f === 'GameFontAmiri' || f === 'GameFontNoto') {
            return $.activeFontFamily();
        }
        return f;
    };

    var _Window_Base_lineHeight = Window_Base.prototype.lineHeight;
    Window_Base.prototype.lineHeight = function() {
        return _Window_Base_lineHeight.call(this) + $.lineHeightBoost;
    };

    if (typeof Game_System !== 'undefined' && Game_System.prototype.getMessageFontName) {
        var _Game_System_getMessageFontName = Game_System.prototype.getMessageFontName;
        Game_System.prototype.getMessageFontName = function() {
            var f = _Game_System_getMessageFontName.call(this);
            if (f === 'GameFont' || f === 'GameFontAmiri' || f === 'GameFontNoto') {
                return $.activeFontFamily();
            }
            return f;
        };
    }

    //-------------------------------------------------------------------------
    // Bitmap.prototype.drawText override (whole-line Arabic RTL support)
    //-------------------------------------------------------------------------
    var _Bitmap_drawText = Bitmap.prototype.drawText;
    Bitmap.prototype.drawText = function(text, x, y, maxWidth, lineHeight, align) {
        if (text === undefined || text === null) return;
        var str = String(text);
        if (!hasArabic(str)) {
            _Bitmap_drawText.call(this, text, x, y, maxWidth, lineHeight, align);
            return;
        }

        var hasFiniteMax = (maxWidth !== undefined && maxWidth !== null && maxWidth > 0 && maxWidth < 0x10000000);
        maxWidth = hasFiniteMax ? maxWidth : 0xffffffff;
        var effAlign = !hasFiniteMax ? 'left' : ((!align || align === 'left') ? 'right' : align);
        var tokens = splitBidiTokens(str);
        // Reverse reading order (R->L) to visual L->R order for Canvas drawing
        var visual = tokens.slice().reverse();

        var context = this._context;
        var alpha = context.globalAlpha;
        var ty = y + lineHeight - (lineHeight - this.fontSize * 0.7) / 2;

        context.save();
        context.font = this._makeFontNameText();
        context.textBaseline = 'alphabetic';
        context.textAlign = 'left';

        var widths = [];
        var totalWidth = 0;
        for (var i = 0; i < visual.length; i++) {
            var w = context.measureText(visual[i].text).width;
            widths.push(w);
            totalWidth += w;
        }

        var scale = 1;
        if (totalWidth > maxWidth && maxWidth > 0) {
            scale = maxWidth / totalWidth;
        }
        var drawTotal = totalWidth * scale;

        var startX = x;
        if (effAlign === 'center') {
            startX = x + (maxWidth - drawTotal) / 2;
        } else if (effAlign === 'right') {
            startX = x + maxWidth - drawTotal;
        }

        context.translate(startX, ty);
        if (scale < 1) {
            context.scale(scale, 1);
        }

        var cx = 0;
        for (var j = 0; j < visual.length; j++) {
            var tok = visual[j];
            if (tok.dir !== 'space') {
                context.globalAlpha = alpha;
                this._drawTextOutline(tok.text, cx, 0, widths[j] + 4);
                context.globalAlpha = alpha;
                this._drawTextBody(tok.text, cx, 0, widths[j] + 4);
            }
            cx += widths[j];
        }

        context.restore();
        this._setDirty();
    };

    //-------------------------------------------------------------------------
    // Escape-code preserving tokenizer for drawTextEx / Window_Message
    // Splits converted text (with \x1b escapes already substituted for \V,\N,\P,\G)
    // into lines containing reading-order escape tokens and BiDi text runs.
    //-------------------------------------------------------------------------
    var ESC_REGEX = /\x1b([\$\.\|\^!><\{\}\\]|[A-Z]+)(?:\[(\d+)\])?/gi;

    function tokenizeRichText(text) {
        var lines = [];
        var currentLine = [];
        var lastIdx = 0;

        function pushPlain(segment) {
            if (!segment) return;
            var parts = segment.split(/(\n|\f)/);
            for (var p = 0; p < parts.length; p++) {
                var part = parts[p];
                if (!part) continue;
                if (part === '\n') {
                    lines.push(currentLine);
                    currentLine = [];
                } else if (part === '\f') {
                    currentLine.push({ kind: 'newpage' });
                    lines.push(currentLine);
                    currentLine = [];
                } else {
                    var toks = splitBidiTokens(part);
                    for (var t = 0; t < toks.length; t++) {
                        currentLine.push(toks[t]);
                    }
                }
            }
        }

        ESC_REGEX.lastIndex = 0;
        var match;
        while ((match = ESC_REGEX.exec(text)) !== null) {
            if (match.index > lastIdx) {
                pushPlain(text.slice(lastIdx, match.index));
            }
            var rawCode = match[1].toUpperCase();
            var param = match[2] !== undefined ? parseInt(match[2], 10) : null;
            currentLine.push({
                kind: 'esc',
                code: rawCode,
                param: param,
                raw: match[0]
            });
            lastIdx = match.index + match[0].length;
        }
        if (lastIdx < text.length) {
            pushPlain(text.slice(lastIdx));
        }
        lines.push(currentLine);
        return lines;
    }
    $.tokenizeRichText = tokenizeRichText;

    //-------------------------------------------------------------------------
    // Offscreen HarfBuzz Run Surface Builder for seamless typewriter reveal
    // Renders a single run (e.g., an Arabic word, LTR phrase, or punctuation)
    // once with outline + fill onto a padded offscreen canvas, and builds
    // proportional integer slice boundaries for character-by-character blit.
    //-------------------------------------------------------------------------
    var OFF_PAD_X = 10;
    var OFF_PAD_Y = 18;

    function buildRunSurface(win, tok) {
        var text = tok.text;
        var bmp = win.contents;
        var fontSize = bmp.fontSize;
        var lineH = win._rtlCurrentLineHeight || win.calcTextHeight({ text: text, index: 0 }, false) || win.lineHeight();
        var fontStr = bmp._makeFontNameText();
        var outlineW = bmp.outlineWidth || 4;

        var measCanvas = buildRunSurface._measCanvas || document.createElement('canvas');
        buildRunSurface._measCanvas = measCanvas;
        var mctx = measCanvas.getContext('2d');
        mctx.font = fontStr;
        var exactW = mctx.measureText(text).width;
        var drawW = Math.max(1, Math.ceil(exactW));

        var c = document.createElement('canvas');
        c.width = drawW + OFF_PAD_X * 2;
        c.height = Math.ceil(lineH) + OFF_PAD_Y * 2;
        var ctx = c.getContext('2d');
        var ty = OFF_PAD_Y + lineH - (lineH - fontSize * 0.7) / 2;

        ctx.save();
        ctx.font = fontStr;
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        ctx.lineJoin = 'round';
        if (tok.dir !== 'space') {
            if (outlineW > 0) {
                ctx.strokeStyle = bmp.outlineColor;
                ctx.lineWidth = outlineW;
                ctx.strokeText(text, OFF_PAD_X, ty);
            }
            ctx.fillStyle = bmp.textColor;
            ctx.fillText(text, OFF_PAD_X, ty);
        }
        ctx.restore();

        // Compute per-logical-character cumulative pixel cutoffs for smooth typing
        var shaped = tok.dir === 'rtl' ? shapeArabic(text) : text;
        var nSteps = Math.max(1, shaped.length);
        var weights = [];
        var wSum = 0;
        mctx.font = fontStr;
        for (var i = 0; i < nSteps; i++) {
            var ch = shaped[i];
            var w = HARAKAT_RE.test(ch) ? 0.05 : Math.max(0.5, mctx.measureText(ch).width);
            weights.push(w);
            wSum += w;
        }
        var cutoffs = [];
        var acc = 0;
        for (var j = 0; j < nSteps; j++) {
            acc += weights[j];
            if (j === nSteps - 1) {
                cutoffs.push(drawW);
            } else {
                cutoffs.push(Math.round((acc / wSum) * drawW));
            }
        }

        return {
            canvas: c,
            width: exactW,
            drawW: drawW,
            height: c.height,
            lineH: lineH,
            padX: OFF_PAD_X,
            padY: OFF_PAD_Y,
            dir: tok.dir,
            steps: nSteps,
            cutoffs: cutoffs,
            revealedPx: 0,
            stepIndex: 0
        };
    }

    function blitRunSlice(win, surf, runLeftX, lineTopY, targetPx, measureOnly) {
        if (measureOnly || surf.dir === 'space') {
            surf.revealedPx = targetPx;
            return;
        }
        var prev = surf.revealedPx;
        var curr = Math.max(prev, Math.min(surf.drawW, targetPx));
        if (curr <= prev) return;

        var includeLeftPad = (surf.dir === 'rtl') ? (curr >= surf.drawW) : (prev === 0);
        var includeRightPad = (surf.dir === 'rtl') ? (prev === 0) : (curr >= surf.drawW);

        var sx, sw, dx;
        if (surf.dir === 'rtl') {
            // Reveal from RIGHT edge moving LEFT inside the offscreen surface
            var xStartLogical = surf.drawW - curr;
            var xEndLogical   = surf.drawW - prev;
            sx = surf.padX + xStartLogical - (includeLeftPad ? surf.padX : 0);
            sw = (xEndLogical - xStartLogical) + (includeLeftPad ? surf.padX : 0) + (includeRightPad ? surf.padX : 0);
            dx = runLeftX + xStartLogical - (includeLeftPad ? surf.padX : 0);
        } else {
            // Reveal from LEFT edge moving RIGHT inside the offscreen surface
            sx = surf.padX + prev - (includeLeftPad ? surf.padX : 0);
            sw = (curr - prev) + (includeLeftPad ? surf.padX : 0) + (includeRightPad ? surf.padX : 0);
            dx = runLeftX + prev - (includeLeftPad ? surf.padX : 0);
        }

        if (sw <= 0) {
            surf.revealedPx = curr;
            return;
        }

        var ctx = win.contents._context;
        ctx.drawImage(surf.canvas, sx, 0, sw, surf.height, dx, lineTopY - surf.padY, sw, surf.height);
        win.contents._setDirty();
        surf.revealedPx = curr;
    }

    // Helper: create RTL state object
    function createRtlState(win, convertedText, rightEdge, startY, measureOnly) {
        var lines = tokenizeRichText(convertedText);
        return {
            lines: lines,
            lineIdx: 0,
            tokIdx: 0,
            rightEdge: rightEdge,
            x: rightEdge,
            y: startY,
            lineWidth: 0,
            maxLineWidth: 0,
            lineHeight: Math.max(win.lineHeight(), win.calcTextHeight({ text: convertedText, index: 0 }, false) || 0),
            activeSurf: null,
            activeRunLeftX: 0,
            measureOnly: !!measureOnly,
            done: false
        };
    }

    // Helper: greedy RTL word-wrap preserving escape tokens across wrapped lines
    function wrapRtlLines(win, convertedText, maxWidth) {
        var rawLines = tokenizeRichText(convertedText);
        var wrapped = [];
        var measCanvas = buildRunSurface._measCanvas || document.createElement('canvas');
        buildRunSurface._measCanvas = measCanvas;
        var mctx = measCanvas.getContext('2d');
        var limit = Math.max(80, maxWidth - 4);
        var savedFontSize = win.contents.fontSize;

        function measureRun(tok) {
            mctx.font = win.contents._makeFontNameText();
            return mctx.measureText(tok.text).width;
        }

        for (var li = 0; li < rawLines.length; li++) {
            var line = rawLines[li];
            var cur = [];
            var curW = 0;
            var hasVisible = false;
            var pendingEsc = [];

            for (var ti = 0; ti < line.length; ti++) {
                var item = line[ti];
                if (item.kind === 'newpage') {
                    for (var pe0 = 0; pe0 < pendingEsc.length; pe0++) cur.push(pendingEsc[pe0]);
                    pendingEsc = [];
                    cur.push(item);
                    wrapped.push(cur);
                    cur = [];
                    curW = 0;
                    hasVisible = false;
                    continue;
                }
                if (item.kind === 'esc') {
                    if (item.code === '{') win.makeFontBigger();
                    else if (item.code === '}') win.makeFontSmaller();
                    else if (item.code === 'I' && item.param !== null) {
                        var iconW = Window_Base._iconWidth + 4;
                        if (hasVisible && curW + iconW > limit) {
                            wrapped.push(cur);
                            cur = [];
                            curW = 0;
                            hasVisible = false;
                        }
                        for (var pe1 = 0; pe1 < pendingEsc.length; pe1++) cur.push(pendingEsc[pe1]);
                        pendingEsc = [];
                        cur.push(item);
                        curW += iconW;
                        hasVisible = true;
                        continue;
                    }
                    pendingEsc.push(item);
                    continue;
                }
                // item.kind === 'run'
                var w = measureRun(item);
                if (item.dir === 'space') {
                    if (!hasVisible) continue; // Drop leading spaces at start of wrapped line
                    if (curW + w > limit) {
                        wrapped.push(cur);
                        cur = [];
                        curW = 0;
                        hasVisible = false;
                        continue;
                    }
                    for (var pe2 = 0; pe2 < pendingEsc.length; pe2++) cur.push(pendingEsc[pe2]);
                    pendingEsc = [];
                    cur.push(item);
                    curW += w;
                    continue;
                }
                // Visible non-space run
                if (hasVisible && curW + w > limit) {
                    // Trim trailing spaces from finished line
                    while (cur.length > 0 && cur[cur.length - 1].kind === 'run' && cur[cur.length - 1].dir === 'space') {
                        cur.pop();
                    }
                    wrapped.push(cur);
                    cur = [];
                    curW = 0;
                    hasVisible = false;
                }
                for (var pe3 = 0; pe3 < pendingEsc.length; pe3++) cur.push(pendingEsc[pe3]);
                pendingEsc = [];
                cur.push(item);
                curW += w;
                hasVisible = true;
            }
            for (var pe4 = 0; pe4 < pendingEsc.length; pe4++) cur.push(pendingEsc[pe4]);
            wrapped.push(cur);
        }

        win.contents.fontSize = savedFontSize;
        return wrapped;
    }
    $.wrapRtlLines = wrapRtlLines;

    function executeRtlEscape(win, st, esc) {
        var code = esc.code;
        var param = esc.param;
        switch (code) {
        case 'C':
            if (param !== null) win.changeTextColor(win.textColor(param));
            break;
        case 'I':
            if (param !== null) {
                var iconBoxW = Window_Base._iconWidth + 4;
                st.x -= iconBoxW;
                st.lineWidth += iconBoxW;
                if (st.lineWidth > st.maxLineWidth) st.maxLineWidth = st.lineWidth;
                if (!st.measureOnly) {
                    win.drawIcon(param, st.x + 2, st.y + 2);
                }
            }
            break;
        case '{':
            win.makeFontBigger();
            break;
        case '}':
            win.makeFontSmaller();
            break;
        case '.':
            if (win.startWait && !st.measureOnly) win.startWait(15);
            break;
        case '|':
            if (win.startWait && !st.measureOnly) win.startWait(60);
            break;
        case '!':
            if (win.startPause && !st.measureOnly && !(win.isFastForward && win.isFastForward())) {
                win.startPause();
            }
            break;
        case '>':
            win._lineShowFast = true;
            break;
        case '<':
            win._lineShowFast = false;
            break;
        case '^':
            win._pauseSkip = true;
            break;
        case '$':
            if (win._goldWindow && !st.measureOnly) win._goldWindow.open();
            break;
        case 'W':
            if (param !== null && win.startWait && !st.measureOnly) win.startWait(param);
            break;
        default:
            break;
        }
    }

    // Advance RTL state by one typewriter step (or full draw when fast=true).
    // Returns true if work remains, false if finished.
    function stepRtlState(win, st, fast) {
        while (st.lineIdx < st.lines.length) {
            var line = st.lines[st.lineIdx];

            // Finish currently active run surface if any
            if (st.activeSurf) {
                var surf = st.activeSurf;
                if (fast) {
                    blitRunSlice(win, surf, st.activeRunLeftX, st.y, surf.drawW, st.measureOnly);
                    st.activeSurf = null;
                    st.tokIdx++;
                    continue;
                } else {
                    var target = surf.cutoffs[surf.stepIndex];
                    blitRunSlice(win, surf, st.activeRunLeftX, st.y, target, st.measureOnly);
                    surf.stepIndex++;
                    if (surf.stepIndex >= surf.steps) {
                        st.activeSurf = null;
                        st.tokIdx++;
                    }
                    return true;
                }
            }

            if (st.tokIdx >= line.length) {
                if (st.lineWidth > st.maxLineWidth) st.maxLineWidth = st.lineWidth;
                st.lineIdx++;
                st.tokIdx = 0;
                st.x = st.rightEdge;
                st.lineWidth = 0;
                if (st.lineIdx < st.lines.length) {
                    st.y += st.lineHeight;
                    win._lineShowFast = false;
                    if (win.needsNewPage && !st.measureOnly &&
                        st.y + st.lineHeight > win.contents.height) {
                        st.pauseForPage = true;
                        win.startPause();
                        return true;
                    }
                }
                continue;
            }

            var item = line[st.tokIdx];
            if (item.kind === 'newpage') {
                st.tokIdx++;
                if (!st.measureOnly && win.startPause) {
                    st.pauseForPage = true;
                    st.y = win.contents.height;
                    win.startPause();
                    return true;
                }
                continue;
            }
            if (item.kind === 'esc') {
                st.tokIdx++;
                executeRtlEscape(win, st, item);
                if (!fast && (win.pause || win._waitCount > 0)) {
                    return true;
                }
                continue;
            }

            // item.kind === 'run'
            win._rtlCurrentLineHeight = st.lineHeight;
            var newSurf = buildRunSurface(win, item);
            var runLeftX = st.x - newSurf.width;
            st.x = runLeftX;
            st.lineWidth += newSurf.width;
            if (st.lineWidth > st.maxLineWidth) st.maxLineWidth = st.lineWidth;
            st.activeSurf = newSurf;
            st.activeRunLeftX = runLeftX;

            if (fast) {
                blitRunSlice(win, newSurf, runLeftX, st.y, newSurf.drawW, st.measureOnly);
                st.activeSurf = null;
                st.tokIdx++;
            } else {
                // Immediately reveal first character step of this run
                var firstTarget = newSurf.cutoffs[0];
                blitRunSlice(win, newSurf, runLeftX, st.y, firstTarget, st.measureOnly);
                newSurf.stepIndex = 1;
                if (newSurf.stepIndex >= newSurf.steps) {
                    st.activeSurf = null;
                    st.tokIdx++;
                }
                return true;
            }
        }

        if (st.lineWidth > st.maxLineWidth) st.maxLineWidth = st.lineWidth;
        st.done = true;
        return false;
    }

    //-------------------------------------------------------------------------
    // Window_NameEdit & Window_NameInput fix (keeps Latin strictly LTR and
    // prevents off-screen drawText / disconnected chars / stock MV maxLen bug)
    //-------------------------------------------------------------------------
    if (typeof Window_NameEdit !== 'undefined') {
        var _WNE_init_rtl = Window_NameEdit.prototype.initialize;
        Window_NameEdit.prototype.initialize = function(actor, maxLength) {
            _WNE_init_rtl.call(this, actor, maxLength);
            // Fix stock RPG Maker MV bug where _name was sliced before _maxLength was set
            if (this._name && this._name.length > this._maxLength) {
                this._name = this._name.slice(0, this._maxLength);
                this._index = this._name.length;
                this.refresh();
            }
        };

        Window_NameEdit.prototype.drawChar = function(index) {
            var ch = this._name[index] || '';
            if (!ch) return;
            var rect = this.itemRect(index);
            this.resetTextColor();
            _Bitmap_drawText.call(this.contents, ch, rect.x, rect.y, rect.width, rect.height, 'center');
        };

        var _WNE_refresh_rtl = Window_NameEdit.prototype.refresh;
        Window_NameEdit.prototype.refresh = function() {
            if (!hasArabic(this._name)) {
                _WNE_refresh_rtl.call(this);
                return;
            }
            this.contents.clear();
            this.drawActorFace(this._actor, 0, 0);
            for (var i = 0; i < this._maxLength; i++) {
                this.drawUnderline(i);
            }
            var totalW = this._maxLength * this.charWidth();
            this.resetTextColor();
            // Render the Arabic default/edited name connected & centered across the slots
            this.contents.drawText(this._name, this.left(), 54, totalW, this.lineHeight(), 'center');
            var curIdx = Math.min(this._index, this._maxLength);
            var rect = this.itemRect(curIdx);
            this.setCursorRect(rect.x, rect.y, rect.width, rect.height);
        };
    }

    if (typeof Window_NameInput !== 'undefined') {
        Window_NameInput.ARABIC1 = [
            'ا','ب','ت','ث','ج',   'ح','خ','د','ذ','ر',
            'ز','س','ش','ص','ض',   'ط','ظ','ع','غ','ف',
            'ق','ك','ل','م','ن',   'ه','و','ي','ة','ى',
            'أ','إ','آ','ؤ','ئ',   'ء','ـ',' ','-','.',
            '0','1','2','3','4',   '5','6','7','8','9',
            '٠','١','٢','٣','٤',   '٥','٦','٧','٨','٩',
            '!','؟','،','؛',':',   '(',')','[',']','«',
            '»','+','=','*','/',   '@','#','$','%','&',
            '\'','"','~','_','^',  ' ',' ',' ','صفحة','موافق'
        ];

        var _WNI_table_ar = Window_NameInput.prototype.table;
        Window_NameInput.prototype.table = function() {
            if ($.isArabic()) {
                var latinPage = Window_NameInput.LATIN1.slice(0, 88).concat(['صفحة', 'موافق']);
                return [Window_NameInput.ARABIC1, latinPage];
            }
            return _WNI_table_ar.call(this);
        };

        var _WNI_refresh_ar = Window_NameInput.prototype.refresh;
        Window_NameInput.prototype.refresh = function() {
            if (!$.isArabic()) {
                _WNI_refresh_ar.call(this);
                return;
            }
            var table = this.table();
            var page = table[this._page] || table[0];
            var origSize = this.contents.fontSize;
            this.contents.clear();
            this.resetTextColor();
            for (var i = 0; i < 90; i++) {
                var rect = this.itemRect(i);
                var label = page[i];
                if (i >= 88) {
                    // Draw compact crisp Arabic action buttons ('صفحة' / 'موافق')
                    this.contents.fontSize = 18;
                    this.contents.drawText(label, rect.x - 2, rect.y, rect.width + 4, rect.height, 'center');
                    this.contents.fontSize = origSize;
                } else {
                    rect.x += 3;
                    rect.width -= 6;
                    // Draw isolated grid glyph cleanly with zero clipping or off-screen shift
                    _Bitmap_drawText.call(this.contents, label, rect.x, rect.y, rect.width, rect.height, 'center');
                }
            }
        };
    }

    //-------------------------------------------------------------------------
    // Window_Base.prototype.drawTextEx override
    //-------------------------------------------------------------------------
    var _Window_Base_drawTextEx = Window_Base.prototype.drawTextEx;
    Window_Base.prototype.drawTextEx = function(text, x, y) {
        if (!text || !hasArabic(text)) {
            return _Window_Base_drawTextEx.call(this, text, x, y);
        }
        var converted = this.convertEscapeCharacters(String(text));
        var measureOnly = !!this._checkWordWrapMode || (y >= this.contents.height);
        var rightEdge = this.contents.width - x;
        var st = createRtlState(this, converted, rightEdge, y, measureOnly);
        this.resetFontSettings();
        stepRtlState(this, st, true);
        return Math.ceil(st.maxLineWidth);
    };

    //-------------------------------------------------------------------------
    // Window_Message RTL typewriter support (compatible with YEP_MessageCore)
    //-------------------------------------------------------------------------
    Window_Message.prototype.rtlRightEdge = function() {
        var faceIndent = ($gameMessage.faceName() === '') ? 0 : this.newLineX();
        return this.contents.width - this.textPadding() - faceIndent;
    };

    var _Window_Message_windowHeight = Window_Message.prototype.windowHeight;
    Window_Message.prototype.windowHeight = function() {
        return _Window_Message_windowHeight.call(this) + 8;
    };

    var _Window_Message_refreshPauseSign = Window_Message.prototype._refreshPauseSign;
    Window_Message.prototype._refreshPauseSign = function() {
        _Window_Message_refreshPauseSign.call(this);
        if (this._windowPauseSignSprite) {
            this._windowPauseSignSprite.move(this._width / 2, this._height);
        }
    };

    var _Window_Message_startMessage = Window_Message.prototype.startMessage;
    Window_Message.prototype.startMessage = function() {
        _Window_Message_startMessage.call(this);
        if (this._textState && hasArabic(this._textState.text)) {
            var rightEdge = this.rtlRightEdge();
            this._textState._rtl = createRtlState(this, this._textState.text, rightEdge, 0, false);
            if (this._wordWrap) {
                var maxW = Math.max(80, rightEdge - this.textPadding());
                this._textState._rtl.lines = wrapRtlLines(this, this._textState.text, maxW);
            }
        }
    };

    var _Window_Message_newPage = Window_Message.prototype.newPage;
    Window_Message.prototype.newPage = function(textState) {
        _Window_Message_newPage.call(this, textState);
        if (textState && textState._rtl) {
            textState._rtl.rightEdge = this.rtlRightEdge();
            textState._rtl.x = textState._rtl.rightEdge;
            textState._rtl.y = 0;
            textState._rtl.lineHeight = this.calcTextHeight({ text: textState.text, index: 0 }, false) || this.lineHeight();
            textState._rtl.pauseForPage = false;
        }
    };

    var _Window_Message_updateMessage = Window_Message.prototype.updateMessage;
    Window_Message.prototype.updateMessage = function() {
        if (this._textState && this._textState._rtl) {
            var st = this._textState._rtl;
            while (!st.done) {
                if (st.pauseForPage) {
                    st.pauseForPage = false;
                    this.newPage(this._textState);
                }
                this.updateShowFast();
                var fast = !!(this._showFast || this._lineShowFast);
                stepRtlState(this, st, fast);
                if (!fast) break;
                if (this.pause || this._waitCount > 0) break;
            }
            if (st.done) {
                this.onEndOfText();
            }
            return true;
        }
        return _Window_Message_updateMessage.call(this);
    };

    //-------------------------------------------------------------------------
    // DreamX_ChoiceHelp RTL support (prevents reversed/disconnected ChoiceMessage)
    //-------------------------------------------------------------------------
    if (typeof Imported !== 'undefined' && Imported.DreamX_ChoiceHelp && Window_ChoiceList.prototype.updateHelp) {
        var _DreamX_Window_ChoiceList_updateHelp = Window_ChoiceList.prototype.updateHelp;
        Window_ChoiceList.prototype.updateHelp = function() {
            var msgList = $gameMessage && $gameMessage._choiceMessages;
            var message = msgList ? msgList[this.index()] : '';
            if (!message || !hasArabic(message)) {
                _DreamX_Window_ChoiceList_updateHelp.call(this);
                return;
            }
            var help = ($gameMessage._choiceHelps && $gameMessage._choiceHelps[this.index()]) || '';
            if (this._helpWindow) {
                if (help) {
                    this._helpWindow.setText(help);
                    this._helpWindow.visible = true;
                } else {
                    this._helpWindow.setText('');
                }
            }
            var face = $gameMessage._choiceFaces ? $gameMessage._choiceFaces[this.index()] : null;
            var faceName = $gameMessage._originalFaceName || '';
            var faceIndex = $gameMessage._originalFaceIndex || 0;
            var messageWindow = SceneManager._scene && SceneManager._scene._messageWindow;
            this.hasChoiceMessage = true;
            if (!messageWindow) return;

            messageWindow.contents.clear();
            if (face && (face.index || face.name)) {
                if (face.index) faceIndex = face.index;
                if (face.name) faceName = face.name;
            }
            if (faceIndex !== $gameMessage.faceIndex() || faceName !== $gameMessage.faceName()) {
                $gameMessage.setFaceImage(faceName, faceIndex);
            }
            messageWindow.drawMessageFace();
            messageWindow.resetFontSettings();
            var wantWrap = /<WordWrap>/i.test(message) || !!($gameSystem && $gameSystem.wordWrap && $gameSystem.wordWrap());
            var converted = messageWindow.convertEscapeCharacters(String(message));
            var rightEdge = messageWindow.rtlRightEdge();
            var maxW = Math.max(80, rightEdge - messageWindow.textPadding());
            var st = createRtlState(messageWindow, converted, rightEdge, 0, false);
            if (wantWrap || messageWindow._wordWrap) {
                st.lines = wrapRtlLines(messageWindow, converted, maxW);
            }
            stepRtlState(messageWindow, st, true);
        };
    }

    //-------------------------------------------------------------------------
    // Window_Help dynamic height fitting for Arabic LineHeightBoost
    //-------------------------------------------------------------------------
    var _Window_Help_initialize = Window_Help.prototype.initialize;
    Window_Help.prototype.initialize = function(numLines) {
        this._rtlBaseLines = numLines || 2;
        _Window_Help_initialize.call(this, numLines);
        var minH = this.fittingHeight(this._rtlBaseLines);
        if (this.height < minH) {
            this.height = minH;
            this.createContents();
        }
    };

    var _Window_Help_setText = Window_Help.prototype.setText;
    Window_Help.prototype.setText = function(text) {
        var resized = false;
        if (text && hasArabic(text)) {
            var linesCount = String(text).split('\n').length;
            var targetLines = Math.max(this._rtlBaseLines || 2, linesCount);
            var neededH = this.fittingHeight(targetLines);
            if (this.height !== neededH) {
                this.height = neededH;
                this.createContents();
                resized = true;
            }
        }
        _Window_Help_setText.call(this, text);
        if (resized && this._text === text) {
            this.refresh();
        }
    };

    //-------------------------------------------------------------------------
    // YEP_MessageCore Window_NameBox RTL positioning & sizing
    //-------------------------------------------------------------------------
    if (typeof Window_NameBox !== 'undefined') {
        var _Window_NameBox_refresh = Window_NameBox.prototype.refresh;
        Window_NameBox.prototype.refresh = function(text, position) {
            if (hasArabic(text) && position === 1) {
                position = 5; // Place Arabic NameBox on top-right by default
            }
            return _Window_NameBox_refresh.call(this, text, position);
        };

        var _Window_NameBox_windowWidth = Window_NameBox.prototype.windowWidth;
        Window_NameBox.prototype.windowWidth = function() {
            if (hasArabic(this._text)) {
                this.resetFontSettings();
                var dw = this.textWidthEx(this._text);
                dw += this.padding * 2;
                var extra = (typeof Yanfly !== 'undefined' && Yanfly.Param && Yanfly.Param.MSGNameBoxPadding)
                    ? eval(Yanfly.Param.MSGNameBoxPadding)
                    : this.standardPadding() * 2;
                return Math.ceil(dw + Math.max(24, extra * 0.6));
            }
            return _Window_NameBox_windowWidth.call(this);
        };
    }

    //-------------------------------------------------------------------------
    // Window_Command consistent font settings before drawing each button
    //-------------------------------------------------------------------------
    var _Window_Command_drawItem = Window_Command.prototype.drawItem;
    Window_Command.prototype.drawItem = function(index) {
        this.resetFontSettings();
        _Window_Command_drawItem.call(this, index);
    };

    //-------------------------------------------------------------------------
    // Window_ChoiceList RTL rendering & comfortable horizontal padding
    //-------------------------------------------------------------------------
    var CHOICE_RTL_PAD_SIDE = 14;

    function choicesHaveArabic() {
        var choices = $gameMessage ? $gameMessage.choices() : null;
        if (!choices) return false;
        for (var i = 0; i < choices.length; i++) {
            if (hasArabic(choices[i])) return true;
        }
        return false;
    }

    var _Window_ChoiceList_windowWidth = Window_ChoiceList.prototype.windowWidth;
    Window_ChoiceList.prototype.windowWidth = function() {
        var w = _Window_ChoiceList_windowWidth.call(this);
        if (choicesHaveArabic()) {
            w = Math.min(w + CHOICE_RTL_PAD_SIDE * 2, Graphics.boxWidth);
        }
        return w;
    };

    var _Window_ChoiceList_drawItem = Window_ChoiceList.prototype.drawItem;
    Window_ChoiceList.prototype.drawItem = function(index) {
        var name = this.commandName(index);
        if (!hasArabic(name) && !choicesHaveArabic()) {
            _Window_ChoiceList_drawItem.call(this, index);
            return;
        }
        var rect = this.itemRectForText(index);
        if (hasArabic(name)) {
            var padRight = this.contents.width - (rect.x + rect.width) + CHOICE_RTL_PAD_SIDE;
            this.drawTextEx(name, padRight, rect.y);
            return;
        }
        // Align Latin choices (e.g. "Fear & Hunger") flush-right alongside Arabic choices
        this.resetFontSettings();
        var w = this.textWidthEx ? this.textWidthEx(name) : this.textWidth(name);
        var drawX = Math.max(rect.x, rect.x + rect.width - CHOICE_RTL_PAD_SIDE - w);
        this.drawTextEx(name, drawX, rect.y);
    };

    //-------------------------------------------------------------------------
    // Window_Base.prototype.drawItemName & Window_ItemList.prototype.drawItem
    // Icon on the RIGHT, Arabic item name right-aligned, quantity on the LEFT
    // with generous 16px separation so digits never crowd Arabic letters.
    //-------------------------------------------------------------------------
    var ITEM_QTY_GAP = 16;

    var _Window_Base_drawItemName = Window_Base.prototype.drawItemName;
    Window_Base.prototype.drawItemName = function(item, x, y, width) {
        if (!item || !hasArabic(item.name)) {
            _Window_Base_drawItemName.call(this, item, x, y, width);
            return;
        }
        width = width || 312;
        var iconBoxWidth = Window_Base._iconWidth + 8;
        var iconY = y + Math.floor((this.lineHeight() - Window_Base._iconHeight) / 2);
        this.resetTextColor();
        this.drawIcon(item.iconIndex, x + width - Window_Base._iconWidth - 2, iconY);
        this.drawText(item.name, x, y, width - iconBoxWidth, 'right');
    };

    var _Window_ItemList_drawItem = Window_ItemList.prototype.drawItem;
    Window_ItemList.prototype.drawItem = function(index) {
        var item = this._data[index];
        if (!item || !hasArabic(item.name)) {
            _Window_ItemList_drawItem.call(this, index);
            return;
        }
        var pad = this.textPadding();
        var numW = Math.max(this.numberWidth(), Math.ceil(this.textWidth('×999'))) + 6;
        var rect = this.itemRect(index);
        this.changePaintOpacity(this.isEnabled(item));
        this.drawText('×' + $gameParty.numItems(item), rect.x + pad, rect.y, numW, 'left');
        this.drawItemName(item, rect.x + pad + numW + ITEM_QTY_GAP, rect.y, rect.width - pad * 2 - numW - ITEM_QTY_GAP);
        this.changePaintOpacity(1);
    };

    //-------------------------------------------------------------------------
    // Window_SkillList RTL layout: Icon on the RIGHT, Arabic skill name next
    // to it, MP/TP cost on the far LEFT matching Window_ItemList quantities.
    //-------------------------------------------------------------------------
    var SKILL_COST_GAP = 16;

    var _Window_SkillList_drawItem = Window_SkillList.prototype.drawItem;
    Window_SkillList.prototype.drawItem = function(index) {
        var skill = this._data[index];
        if (!skill || !hasArabic(skill.name)) {
            _Window_SkillList_drawItem.call(this, index);
            return;
        }
        var pad = this.textPadding();
        var costW = Math.max(this.costWidth(), Math.ceil(this.textWidth('000'))) + 6;
        var rect = this.itemRect(index);
        this.changePaintOpacity(this.isEnabled(skill));
        this.drawSkillCost(skill, rect.x + pad, rect.y, costW);
        this.drawItemName(skill, rect.x + pad + costW + SKILL_COST_GAP, rect.y, rect.width - pad * 2 - costW - SKILL_COST_GAP);
        this.changePaintOpacity(1);
    };

    var _Window_SkillList_drawSkillCost = Window_SkillList.prototype.drawSkillCost;
    Window_SkillList.prototype.drawSkillCost = function(skill, x, y, width) {
        if (!skill || !hasArabic(skill.name)) {
            _Window_SkillList_drawSkillCost.call(this, skill, x, y, width);
            return;
        }
        if (this._actor.skillTpCost(skill) > 0) {
            this.changeTextColor(this.tpCostColor());
            this.drawText(this._actor.skillTpCost(skill), x, y, width, 'left');
        } else if (this._actor.skillMpCost(skill) > 0) {
            this.changeTextColor('#e8734e');
            this.drawText(this._actor.skillMpCost(skill), x, y, width, 'left');
        }
    };

    //-------------------------------------------------------------------------
    // 1. YEP_StatusMenuCore: fix Parameters label/value overlap (label right, value left)
    //-------------------------------------------------------------------------
    if (typeof Window_StatusInfo !== 'undefined' && Window_StatusInfo.prototype.drawGeneralParam) {
        var _Window_StatusInfo_drawGeneralParam = Window_StatusInfo.prototype.drawGeneralParam;
        Window_StatusInfo.prototype.drawGeneralParam = function() {
            if (!hasArabic(TextManager.level) && !hasArabic(TextManager.param(0))) {
                _Window_StatusInfo_drawGeneralParam.call(this);
                return;
            }
            var rect = new Rectangle();
            rect.width = (this.contents.width - this.standardPadding()) / 2;
            rect.y = this.lineHeight() * 2;
            rect.height = this.lineHeight();
            var dx = rect.x + this.textPadding();
            var dw = rect.width - this.textPadding() * 2;
            var valW = Math.max(48, this.textWidth('9999'));
            this.drawDarkRect(rect.x, rect.y, rect.width, rect.height);
            this.changeTextColor(this.systemColor());
            this.drawText(TextManager.level, dx + valW + 6, rect.y, dw - valW - 6, 'right');
            this.changeTextColor(this.normalColor());
            this.drawText(Yanfly.Util.toGroup(this._actor.level), dx, rect.y, valW, 'left');

            for (var i = 0; i < 8; ++i) {
                if (i < 2) {
                    rect.y += this.lineHeight();
                } else if (i === 2) {
                    rect.y += this.lineHeight();
                    rect.width /= 2;
                    dw = rect.width - this.textPadding() * 2;
                    valW = Math.max(38, this.textWidth('999'));
                } else if (i % 2 === 0) {
                    rect.x = 0;
                    dx = rect.x + this.textPadding();
                    rect.y += this.lineHeight();
                } else {
                    rect.x += rect.width;
                    dx += rect.width;
                }
                this.drawDarkRect(rect.x, rect.y, rect.width, rect.height);
                this.changeTextColor(this.systemColor());
                this.drawText(TextManager.param(i), dx + valW + 6, rect.y, dw - valW - 6, 'right');
                this.changeTextColor(this.normalColor());
                this.drawText(Yanfly.Util.toGroup(this._actor.param(i)), dx, rect.y, valW, 'left');
            }
        };
    }

    //-------------------------------------------------------------------------
    // 2. YEP_OptionsCore: Arabic ON / OFF defaults & clean label column
    //-------------------------------------------------------------------------
    if (typeof Window_Options !== 'undefined' && Window_Options.prototype.drawOptionsOnOff) {
        var _Window_Options_drawOptionsOnOff = Window_Options.prototype.drawOptionsOnOff;
        Window_Options.prototype.drawOptionsOnOff = function(index, onText, offText) {
            onText = onText || 'تشغيل';
            offText = offText || 'إيقاف';
            _Window_Options_drawOptionsOnOff.call(this, index, onText, offText);
        };
    }

    if (typeof Window_Options !== 'undefined' && Window_Options.prototype.drawOptionsName) {
        var _Window_Options_drawOptionsName = Window_Options.prototype.drawOptionsName;
        Window_Options.prototype.drawOptionsName = function(index) {
            var name = this.commandName(index);
            if (!hasArabic(name)) {
                _Window_Options_drawOptionsName.call(this, index);
                return;
            }
            var rect = this.itemRectForText(index);
            var statusWidth = this.statusWidth();
            var titleWidth = Math.max(80, rect.width - statusWidth - 14);
            this.resetTextColor();
            this.changePaintOpacity(this.isCommandEnabled(index));
            // Right-aligned strictly within the label column (never overlapping ON/OFF or gauge)
            this.drawText(name, rect.x, rect.y, titleWidth, 'right');
        };
    }

    //-------------------------------------------------------------------------
    // 3. Battle & Status HP/MP gauges: clear separation & readable labels
    //-------------------------------------------------------------------------
    var _Window_Base_drawActorHp = Window_Base.prototype.drawActorHp;
    Window_Base.prototype.drawActorHp = function(actor, x, y, width) {
        width = width || 186;
        if (!hasArabic(TextManager.hpA)) {
            _Window_Base_drawActorHp.call(this, actor, x, y, width);
            return;
        }
        var color1 = this.hpGaugeColor1();
        var color2 = this.hpGaugeColor2();
        this.drawGauge(x, y, width, actor.hpRate(), color1, color2);
        var labelW = Math.min(60, Math.floor(width * 0.42));
        this.changeTextColor(this.systemColor());
        this.drawText(TextManager.hpA, x + width - labelW, y, labelW, 'right');
        if (width >= 165) {
            var valText = actor.hp + '/' + actor.mhp;
            this.changeTextColor(this.hpColor(actor));
            this.drawText(valText, x + 2, y, width - labelW - 8, 'left');
        } else {
            this.changeTextColor(this.hpColor(actor));
            this.drawText(actor.hp, x + 2, y, width - labelW - 8, 'left');
        }
    };

    var _Window_Base_drawActorMp = Window_Base.prototype.drawActorMp;
    Window_Base.prototype.drawActorMp = function(actor, x, y, width) {
        width = width || 186;
        if (!hasArabic(TextManager.mpA)) {
            _Window_Base_drawActorMp.call(this, actor, x, y, width);
            return;
        }
        var color1 = this.mpGaugeColor1();
        var color2 = this.mpGaugeColor2();
        this.drawGauge(x, y, width, actor.mpRate(), color1, color2);
        var labelW = Math.min(60, Math.floor(width * 0.42));
        this.changeTextColor(this.systemColor());
        this.drawText(TextManager.mpA, x + width - labelW, y, labelW, 'right');
        if (width >= 165) {
            var valText = actor.mp + '/' + actor.mmp;
            this.changeTextColor(this.mpColor(actor));
            this.drawText(valText, x + 2, y, width - labelW - 8, 'left');
        } else {
            this.changeTextColor(this.mpColor(actor));
            this.drawText(actor.mp, x + 2, y, width - labelW - 8, 'left');
        }
    };

    var _Window_BattleStatus_drawGaugeAreaWithoutTp = Window_BattleStatus.prototype.drawGaugeAreaWithoutTp;
    Window_BattleStatus.prototype.drawGaugeAreaWithoutTp = function(rect, actor) {
        if (!hasArabic(TextManager.hpA) && !hasArabic(TextManager.mpA)) {
            _Window_BattleStatus_drawGaugeAreaWithoutTp.call(this, rect, actor);
            return;
        }
        // Separate Mind (left) and Body (right) gauges with 30px clear gap
        this.drawActorMp(actor, rect.x + 0, rect.y, 148);
        this.drawActorHp(actor, rect.x + 178, rect.y, 152);
    };

    //-------------------------------------------------------------------------
    // 4. Window_EquipStatus RTL layout: [New] <- [Current] [Param Name]
    //-------------------------------------------------------------------------
    var _Window_EquipStatus_drawItem = Window_EquipStatus.prototype.drawItem;
    Window_EquipStatus.prototype.drawItem = function(x, y, paramId) {
        if (!hasArabic(TextManager.param(paramId))) {
            _Window_EquipStatus_drawItem.call(this, x, y, paramId);
            return;
        }
        var w = this.contents.width;
        var pad = this.textPadding();
        var nameW = 122;
        var nameX = w - pad - nameW;
        this.changeTextColor(this.systemColor());
        this.drawText(TextManager.param(paramId), nameX, y, nameW, 'right');
        if (this._actor) {
            this.resetTextColor();
            this.drawText(this._actor.param(paramId), nameX - 54, y, 48, 'right');
        }
        this.changeTextColor(this.systemColor());
        this.drawText('\u2190', nameX - 88, y, 28, 'center');
        if (this._tempActor) {
            var newValue = this._tempActor.param(paramId);
            var diffvalue = newValue - this._actor.param(paramId);
            this.changeTextColor(this.paramchangeTextColor(diffvalue));
            this.drawText(newValue, Math.max(pad, nameX - 142), y, 48, 'right');
        }
    };

    //-------------------------------------------------------------------------
    // 5. Window_SavefileList: align game title right, clear of party sprites
    //-------------------------------------------------------------------------
    var _Window_SavefileList_drawGameTitle = Window_SavefileList.prototype.drawGameTitle;
    Window_SavefileList.prototype.drawGameTitle = function(info, x, y, width) {
        if (info && info.title && hasArabic(TextManager.file)) {
            this.drawText(info.title, x, y, width, 'right');
            return;
        }
        _Window_SavefileList_drawGameTitle.call(this, info, x, y, width);
    };

    //-------------------------------------------------------------------------
    // 6. Lightweight dynamic feminine conjugation layer for BattleLog
    // Verified feminine actors: Girl(2), Knight/D'arce(3), Moonless(7)
    // Verified feminine enemies: Black witch, Cavemother, Female molded,
    // Lady of Moon, Skin granny, Sylvian, Butterfly, D'arce, The girl, Moonless
    //-------------------------------------------------------------------------
    var FEMININE_ACTOR_IDS = { 2: true, 3: true, 7: true };
    var FEMININE_NAMES_STATIC = [
        'الفتاة', 'الفارسة', 'دارْس', 'مونلس',
        'الساحرة السوداء', 'أم الكهوف', 'ممسوخة', 'سيدة القمر',
        'جدّة الجلود', 'سيلفيان', 'الفراشة',
        "D'arce", 'The girl', 'Moonless', 'Black witch',
        'Cavemother', 'Female molded', 'Lady of Moon',
        'Skin granny', 'Sylvian', 'Butterfly'
    ];
    var FEMININE_REPLACEMENTS = [
        ['تملّكته شهوة الدم!', 'تملّكتها شهوة الدم!'],
        ['محصّن بالترس!', 'محصّنة بالترس!'],
        ['زال عنه الصمت!', 'زال عنها الصمت!'],
        ['هدأ غضبه!', 'هدأ غضبها!'],
        ['استعاد تركيزه!', 'استعادت تركيزها!'],
        ['زال عنه الافتتان!', 'زال عنها الافتتان!'],
        ['استعاد بصره!', 'استعادت بصرها!'],
        ['فقد ذراعه!', 'فقدت ذراعها!'],
        ['فقد ساقه!', 'فقدت ساقها!'],
        ['أصابه نزيف شرجي!', 'أصابها نزيف شرجي!'],
        ['أُصيب بكسر!', 'أُصيبت بكسر!'],
        ['أُصيب بالصمت!', 'أُصيبت بالصمت!'],
        ['أُصيب بالعمى!', 'أُصيبت بالعمى!'],
        ['تسمّم!', 'تسمّمت!'],
        ['استشاط غضباً!', 'استشاطت غضباً!'],
        ['ارتبك!', 'ارتبكت!'],
        ['افتُتن!', 'افتُتنت!'],
        ['غطّ في النوم!', 'غطّت في النوم!'],
        ['عاد إلى الحياة!', 'عادت إلى الحياة!'],
        ['نائم.', 'نائمة.'],
        ['استيقظ!', 'استيقظت!'],
        ['سقط!', 'سقطت!'],
        ['قُتل!', 'قُتلت!'],
        ['لم يتلقَّ', 'لم تتلقَّ'],
        ['تلقّى', 'تلقّت'],
        ['استعاد', 'استعادت'],
        ['اكتسب', 'اكتسبت'],
        ['ارتقى', 'ارتقت'],
        ['تصدّى', 'تصدّت'],
        ['محصّن', 'محصّنة'],
        ['تملّكته', 'تملّكتها'],
        ['فقد', 'فقدت'],
        ['يحاول', 'تحاول'],
        ['حمى', 'حمت'],
        ['استخدم', 'استخدمت'],
        ['تفادى', 'تفادت'],
        ['هُزم', 'هُزمت'],
        ['ردّ', 'ردّت'],
        ['انتصر', 'انتصرت'],
        ['أبطل', 'أبطلت'],
        ['عكس', 'عكست'],
        ['باغت', 'باغتت'],
        ['أُخذ', 'أُخذت'],
        ['ظهر', 'ظهرت'],
        ['يهاجم!', 'تهاجم!'],
        ['يدافع.', 'تدافع.'],
        ['يقطّع بسكين جزّار!', 'تقطّع بسكين جزّار!']
    ];

    var AR_WORD_CHAR_RE = /[\u0621-\u064A\u064B-\u065F\u0670]/;

    function replaceArabicPhrase(text, from, to) {
        var fromEndsWithWordChar = AR_WORD_CHAR_RE.test(from.charAt(from.length - 1));
        var startIdx = 0;
        while (startIdx <= text.length - from.length) {
            var idx = text.indexOf(from, startIdx);
            if (idx === -1) break;
            var leftOk = (idx === 0) || !AR_WORD_CHAR_RE.test(text.charAt(idx - 1));
            var afterIdx = idx + from.length;
            var rightOk = !fromEndsWithWordChar || (afterIdx >= text.length) || !AR_WORD_CHAR_RE.test(text.charAt(afterIdx));
            if (leftOk && rightOk) {
                return {
                    changed: true,
                    text: text.slice(0, idx) + to + text.slice(afterIdx)
                };
            }
            startIdx = idx + 1;
        }
        return { changed: false, text: text };
    }

    function collectFeminineSubjects() {
        var names = FEMININE_NAMES_STATIC.slice();
        if (typeof $gameParty !== 'undefined' && $gameParty && $gameParty.members) {
            var members = $gameParty.members();
            for (var i = 0; i < members.length; i++) {
                var a = members[i];
                if (a && FEMININE_ACTOR_IDS[a.actorId()]) {
                    var nm = a.name();
                    if (nm && names.indexOf(nm) < 0) names.push(nm);
                }
            }
        }
        return names;
    }

    function applyFeminineConjugation(text) {
        if (!text || !hasArabic(text)) return text;
        var subjects = collectFeminineSubjects();
        var matched = null;
        for (var i = 0; i < subjects.length; i++) {
            var s = subjects[i];
            if (s && text.indexOf(s) !== -1) {
                matched = s;
                break;
            }
        }
        if (!matched) return text;
        // Apply only the first matching whole-word/phrase conjugation pattern cleanly
        for (var j = 0; j < FEMININE_REPLACEMENTS.length; j++) {
            var pair = FEMININE_REPLACEMENTS[j];
            var res = replaceArabicPhrase(text, pair[0], pair[1]);
            if (res.changed) {
                return res.text;
            }
        }
        return text;
    }
    $.applyFeminineConjugation = applyFeminineConjugation;

    var _Window_BattleLog_addText = Window_BattleLog.prototype.addText;
    Window_BattleLog.prototype.addText = function(text) {
        text = applyFeminineConjugation(text);
        _Window_BattleLog_addText.call(this, text);
    };

    //-------------------------------------------------------------------------
    // 7. GALV_BustMenu RTL fixes: prevent actor name right-edge clip & align
    //    Hunger/EXP row RTL to match Body (الجسد) and Mind (العقل) rows.
    //-------------------------------------------------------------------------
    if (typeof Galv !== 'undefined' && Galv.BM) {
        var _Window_MenuStatus_drawActorName = Window_MenuStatus.prototype.drawActorName;
        Window_MenuStatus.prototype.drawActorName = function(actor, x, y, width) {
            if (width === undefined && typeof this.bustWidth === 'function') {
                var width2 = Math.max(100, this.bustWidth() - this.textPadding()) - 5;
                width = width2 - 4;
            }
            if (actor && hasArabic(actor.name())) {
                this.changeTextColor(this.hpColor(actor));
                this.drawText(actor.name(), x, y, width || 168, 'right');
                return;
            }
            _Window_MenuStatus_drawActorName.call(this, actor, x, y, width);
        };

        var _Window_MenuStatus_drawActorEXP = Window_MenuStatus.prototype.drawActorEXP;
        Window_MenuStatus.prototype.drawActorEXP = function(actor, x, y, width) {
            if (!hasArabic(Galv.BM.xpLabel)) {
                _Window_MenuStatus_drawActorEXP.call(this, actor, x, y, width);
                return;
            }
            var xprate = actor.isMaxLevel() ? 0 : actor.xpRate();
            if (Galv.BM.xpBar) {
                var color1 = this.xpGaugeColor1();
                var color2 = this.xpGaugeColor2();
                this.drawExpGauge(x, y, width, xprate, color1, color2);
            }
            if (Galv.BM.xpText) {
                var labelW = Math.min(60, Math.floor(width * 0.42));
                var label = xprate > 0 ? Galv.BM.xpLabel : Galv.BM.maxTxt;
                this.changeTextColor(this.systemColor());
                this.drawText(label, x + width - labelW, y, labelW, 'right');
                this.changeTextColor(this.normalColor());
                if (xprate > 0) {
                    this.drawText(actor.nextRequiredExp(), x + 2, y, width - labelW - 8, 'left');
                }
            }
        };
    }

    //-------------------------------------------------------------------------
    // 8. YEP_GabWindow dynamic non-overlap with Window_BattleLog & commands
    //-------------------------------------------------------------------------
    if (typeof Window_Gab !== 'undefined') {
        var _Window_Gab_update = Window_Gab.prototype.update;
        Window_Gab.prototype.update = function() {
            _Window_Gab_update.call(this);
            if (typeof $gameParty === 'undefined' || !$gameParty || !$gameParty.inBattle()) {
                return;
            }
            if (this._fhBaseBattleY === undefined) {
                this._fhBaseBattleY = this.y;
            }
            var scene = SceneManager._scene;
            var lw = scene && scene._logWindow;
            var sw = scene && scene._statusWindow;
            var pcw = scene && scene._partyCommandWindow;
            var acw = scene && scene._actorCommandWindow;
            var hasLog = !!(lw && lw.visible && lw._lines && lw._lines.length > 0);
            var cmdsOpen = !!(
                (pcw && pcw.visible && pcw.openness > 0) ||
                (acw && acw.visible && acw.openness > 0)
            );
            if (hasLog) {
                var logBottom = lw.y + lw._lines.length * lw.lineHeight() + lw.standardPadding() * 2;
                var statusTop = (sw && sw.visible) ? sw.y : (Graphics.boxHeight - 180);
                var targetY = statusTop - this.height;
                if (!cmdsOpen && targetY >= logBottom + 4) {
                    this.y = targetY;
                    if (!this.isHideGabWindow()) {
                        this.visible = true;
                    }
                } else {
                    this.visible = false;
                }
            } else {
                this.y = this._fhBaseBattleY;
                if (!this.isHideGabWindow()) {
                    this.visible = true;
                }
            }
        };
    }

    //-------------------------------------------------------------------------
    // TestMode: Temporary Arabic Title Commands + Real-Window RTL Test Scene
    // Completely inactive when TestMode = false (preserves Izy_RemoveOption.js).
    //-------------------------------------------------------------------------
    if ($.testMode) {
        Scene_Title.prototype.createCommandWindow = function() {
            this._commandWindow = new Window_TitleCommand();
            this._commandWindow.setHandler('newGame',  this.commandNewGame.bind(this));
            this._commandWindow.setHandler('continue', this.commandContinue.bind(this));
            this._commandWindow.setHandler('options',  this.commandOptions.bind(this));
            this.addWindow(this._commandWindow);
        };

        Window_TitleCommand.prototype.makeCommandList = function() {
            this.addCommand('لعبة جديدة', 'newGame');
            this.addCommand('متابعة', 'continue', this.isContinueEnabled());
            this.addCommand('خيارات', 'options');
        };

        Window_TitleCommand.prototype.itemTextAlign = function() {
            return 'center';
        };

        var _Window_TitleCommand_windowWidth = Window_TitleCommand.prototype.windowWidth;
        Window_TitleCommand.prototype.windowWidth = function() {
            return Math.max(250, _Window_TitleCommand_windowWidth.call(this));
        };

        var autoCaptureDir = (typeof process !== 'undefined' && process.env && process.env.FH_AUTO_CAPTURE)
            ? String(process.env.FH_AUTO_CAPTURE).trim()
            : '';

        if (autoCaptureDir && typeof TH !== 'undefined' && TH.PreTitleEvents) {
            TH.PreTitleEvents.ShownOnce = true;
            TH.PreTitleEvents.UseAsTitle = false;
        }

        function writeCaptureFile(filename, cb) {
            var fs = require('fs');
            var path = require('path');
            var outPath = path.join(autoCaptureDir, filename);
            var logPath = path.join(autoCaptureDir, 'capture_log.json');
            var log = {};
            try {
                if (fs.existsSync(logPath)) log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
            } catch (e) {}

            function fallbackSnap(reason) {
                try {
                    var bmp = Bitmap.snap(SceneManager._scene);
                    var dataUrl = bmp._canvas.toDataURL('image/png');
                    var b64 = dataUrl.replace(/^data:image\/png;base64,/, '');
                    fs.writeFileSync(outPath, Buffer.from(b64, 'base64'));
                    log[filename] = { method: 'Bitmap.snap', note: reason || 'ok', bytes: fs.statSync(outPath).size };
                } catch (err) {
                    log[filename] = { method: 'FAILED', error: String(err) };
                }
                try { fs.writeFileSync(logPath, JSON.stringify(log, null, 2), 'utf8'); } catch (e2) {}
                cb();
            }

            try {
                if (typeof nw !== 'undefined' && nw.Window && nw.Window.get) {
                    nw.Window.get().capturePage(function(buf) {
                        if (buf && buf.length > 4096) {
                            fs.writeFileSync(outPath, buf);
                            log[filename] = { method: 'nw.capturePage', bytes: buf.length };
                            try { fs.writeFileSync(logPath, JSON.stringify(log, null, 2), 'utf8'); } catch (e2) {}
                            cb();
                        } else {
                            fallbackSnap('capturePage returned small/empty buffer');
                        }
                    }, { format: 'png', datatype: 'buffer' });
                } else {
                    fallbackSnap('nw.Window unavailable');
                }
            } catch (err) {
                fallbackSnap(String(err));
            }
        }

        // Real-window item preview window (uses real Windowskin, drawItemName, real icons)
        function Window_FH_TestItems() {
            this.initialize.apply(this, arguments);
        }
        Window_FH_TestItems.prototype = Object.create(Window_Selectable.prototype);
        Window_FH_TestItems.prototype.constructor = Window_FH_TestItems;
        Window_FH_TestItems.prototype.initialize = function(x, y, w, h) {
            this._items = [
                { name: 'مشعل مشتعل', iconIndex: 175, qty: 12 },
                { name: 'قطعة قماش', iconIndex: 184, qty: 4 },
                { name: 'عملة فضية', iconIndex: 217, qty: 125 },
                { name: 'مكعب الأعماق', iconIndex: 276, qty: 1 }
            ];
            Window_Selectable.prototype.initialize.call(this, x, y, w, h);
            this.refresh();
            this.select(0);
        };
        Window_FH_TestItems.prototype.maxItems = function() {
            return this._items ? this._items.length : 0;
        };
        Window_FH_TestItems.prototype.itemHeight = function() {
            return 44;
        };
        Window_FH_TestItems.prototype.drawItem = function(index) {
            var it = this._items[index];
            var rect = this.itemRect(index);
            var pad = this.textPadding();
            var numW = Math.max(this.textWidth('0000'), Math.ceil(this.textWidth('×999'))) + 6;
            this.resetTextColor();
            this.drawText('×' + it.qty, rect.x + pad, rect.y, numW, 'left');
            this.drawItemName(it, rect.x + pad + numW + ITEM_QTY_GAP, rect.y, rect.width - pad * 2 - numW - ITEM_QTY_GAP);
        };

        function writeDebugLog(msg) {
            if (!autoCaptureDir) return;
            try {
                var fs = require('fs');
                var path = require('path');
                fs.appendFileSync(path.join(autoCaptureDir, 'debug.log'), '[' + Date.now() + '] ' + msg + '\n', 'utf8');
            } catch (e) {}
        }

        if (autoCaptureDir && typeof window !== 'undefined') {
            window.addEventListener('error', function(e) {
                writeDebugLog('WINDOW ERROR: ' + (e.message || e) + ' at ' + (e.filename || '') + ':' + (e.lineno || '') + ' ' + (e.error && e.error.stack ? e.error.stack : ''));
            });
            var _SM_catch = SceneManager.catchException;
            SceneManager.catchException = function(e) {
                writeDebugLog('SCENE EXCEPTION: ' + (e && e.stack ? e.stack : e));
                _SM_catch.call(this, e);
            };
        }

        // Dedicated RTL proof-of-concept test scene using real game windows
        function Scene_FH_RTLTest() {
            this.initialize.apply(this, arguments);
        }
        Scene_FH_RTLTest.prototype = Object.create(Scene_Base.prototype);
        Scene_FH_RTLTest.prototype.constructor = Scene_FH_RTLTest;

        Scene_FH_RTLTest.prototype.initialize = function() {
            Scene_Base.prototype.initialize.call(this);
            this._step = -1;
            this._frame = 0;
            this._capturing = false;
            this._autoMode = !!autoCaptureDir;
        };

        Scene_FH_RTLTest.prototype.create = function() {
            writeDebugLog('Scene_FH_RTLTest.create start');
            try {
                Scene_Base.prototype.create.call(this);
                this._backSprite1 = new Sprite(ImageManager.loadTitle1($dataSystem.title1Name));
                this._backSprite2 = new Sprite(ImageManager.loadTitle2($dataSystem.title2Name));
                this.addChild(this._backSprite1);
                this.addChild(this._backSprite2);

                // Dim overlay slightly for readability like dark dungeon background
                this._dim = new Sprite(new Bitmap(Graphics.width, Graphics.height));
                this._dim.bitmap.fillAll('rgba(0, 0, 0, 0.45)');
                this.addChild(this._dim);

                this.createWindowLayer();
                writeDebugLog('creating Window_Message');
                this._messageWindow = new Window_Message();
                this.addWindow(this._messageWindow);
                this._messageWindow.subWindows().forEach(function(w) {
                    this.addWindow(w);
                }, this);

                writeDebugLog('creating Window_FH_TestItems');
                this._testItemsWindow = new Window_FH_TestItems(40, 114, 410, 214);
                this._testItemsWindow.openness = 0;
                this._testItemsWindow.hide();
                this.addWindow(this._testItemsWindow);

                // Small header badge showing active font name in PoC test
                this._badge = new Sprite(new Bitmap(Graphics.width, 40));
                this._badge.x = 0;
                this._badge.y = 66;
                this.addChild(this._badge);
                writeDebugLog('Scene_FH_RTLTest.create done');
            } catch (err) {
                writeDebugLog('CREATE THREW: ' + (err && err.stack ? err.stack : err));
                throw err;
            }
        };

        Scene_FH_RTLTest.prototype.drawBadge = function(label) {
            var b = this._badge.bitmap;
            b.clear();
            b.fontSize = 18;
            var tw = b.measureTextWidth(label) + 20;
            b.fillRect(18, 2, tw, 30, 'rgba(0, 0, 0, 0.72)');
            b.textColor = '#ffd27f';
            b.outlineColor = 'rgba(0,0,0,0.9)';
            b.outlineWidth = 3;
            b.drawText(label, 28, 2, Graphics.width - 56, 30, 'left');
        };

        Scene_FH_RTLTest.prototype.start = function() {
            Scene_Base.prototype.start.call(this);
            this.startFadeIn(12, false);
            writeDebugLog('Scene_FH_RTLTest.start done');
        };

        Scene_FH_RTLTest.prototype.showMainDialogue = function() {
            $gameMessage.clear();
            $gameMessage.setBackground(0);
            $gameMessage.setPositionType(2);
            $gameMessage.add("\\N<الكاهن المظلم>اهبط إلى أعماق \\C[2]الآلهة\\C[0] من Oldegård إلى Ma'habre المظلمة،");
            $gameMessage.add("لا تحمل معك سوى 125 عملة فضية في عالم Fear & Hunger (v1.4.1).");
            $gameMessage.add("هل تجرؤ على طرح سؤال أخير قبل أن يبتلعك الظلام؟");
            this.drawBadge('Font: ' + ($.fontChoice.toLowerCase() === 'amiri' ? 'Amiri-Regular.ttf' : 'NotoNaskhArabic-Regular.ttf'));
            writeDebugLog('showMainDialogue font=' + $.fontChoice);
        };

        Scene_FH_RTLTest.prototype.showChoicesAndItems = function() {
            $gameMessage.clear();
            $gameMessage.setBackground(0);
            $gameMessage.setPositionType(2);
            $gameMessage.add("اختر خطوتك التالية داخل السرداب:");
            var choices = [
                "اقترب من المذبح المظلم",
                "استخدم \\C[2]مشعل\\C[0] (3 متبقية)",
                "تراجع نحو السرداب"
            ];
            $gameMessage.setChoices(choices, 0, -1);
            $gameMessage.setChoicePositionType(2);
            $gameMessage._choiceHelps = ['', '', ''];
            $gameMessage._choiceMessages = ['', '', ''];
            $gameMessage._choiceFaces = ['', '', ''];
            this._testItemsWindow.show();
            this._testItemsWindow.open();
            this._testItemsWindow.activate();
            this.drawBadge('Font: ' + ($.fontChoice.toLowerCase() === 'amiri' ? 'Amiri-Regular.ttf' : 'NotoNaskhArabic-Regular.ttf') + ' | Choices + drawItemName');
            writeDebugLog('showChoicesAndItems font=' + $.fontChoice);
        };

        Scene_FH_RTLTest.prototype.update = function() {
            Scene_Base.prototype.update.call(this);
            if (!this._autoMode) {
                if (this._step === -1 && this._fadeDuration === 0) {
                    this._step = 0;
                    this.showMainDialogue();
                }
                if (Input.isTriggered('cancel') || Input.isTriggered('escape')) {
                    SceneManager.goto(Scene_Title);
                }
                if (Input.isTriggered('pagedown')) {
                    $.setFontChoice($.fontChoice.toLowerCase() === 'noto' ? 'Amiri' : 'Noto');
                    this.showMainDialogue();
                }
                return;
            }
            if (this._capturing || this._fadeDuration > 0) return;
            this._frame++;

            if (this._step === -1) {
                this._step = 0;
                this._frame = 0;
                this.showMainDialogue();
                return;
            }

            if (this._step === 0) {
                // Step 0: wait until mid-typing in Window_Message (line 0 around word 'الآلهة' or line 1)
                if (this._messageWindow._textState && this._messageWindow._textState._rtl) {
                    var st = this._messageWindow._textState._rtl;
                    if (this._frame % 10 === 1) {
                        writeDebugLog('step0 frame=' + this._frame + ' line=' + st.lineIdx + ' tok=' + st.tokIdx + ' done=' + st.done + ' open=' + this._messageWindow.openness);
                    }
                    if (!st.done && ((st.lineIdx === 0 && st.tokIdx >= 10) || st.lineIdx >= 1)) {
                        this._capturing = true;
                        writeDebugLog('capturing 03_dialogue_typing at line=' + st.lineIdx + ' tok=' + st.tokIdx);
                        writeCaptureFile('03_dialogue_typing.png', function() {
                            this._capturing = false;
                            this._step = 1;
                            this._frame = 0;
                        }.bind(this));
                    }
                } else if (this._frame % 20 === 1) {
                    writeDebugLog('step0 waiting _textState frame=' + this._frame + ' hasText=' + $gameMessage.hasText() + ' open=' + this._messageWindow.openness + ' pause=' + this._messageWindow.pause);
                }
            } else if (this._step === 1) {
                // Step 1: wait until full dialogue (Noto) finished typing + 12 frames -> 05_compare_noto.png
                if (this._messageWindow.pause && !this._messageWindow._textState && this._frame >= 12) {
                    this._capturing = true;
                    writeDebugLog('capturing 05_compare_noto');
                    writeCaptureFile('05_compare_noto.png', function() {
                        this._capturing = false;
                        this._messageWindow.pause = false;
                        this._messageWindow.terminateMessage();
                        this.showChoicesAndItems();
                        this._step = 2;
                        this._frame = 0;
                    }.bind(this));
                }
            } else if (this._step === 2) {
                // Step 2: wait until choice window & item window fully open (Noto) + 16 frames -> 04_choices_and_items.png
                var cw = this._messageWindow._choiceWindow;
                if (cw && cw.openness === 255 && this._testItemsWindow.openness === 255 && this._frame >= 16) {
                    this._capturing = true;
                    writeDebugLog('capturing 04_choices_and_items');
                    writeCaptureFile('04_choices_and_items.png', function() {
                        this._capturing = false;
                        cw.close();
                        cw.deactivate();
                        this._testItemsWindow.close();
                        this._testItemsWindow.hide();
                        this._messageWindow.pause = false;
                        this._messageWindow.terminateMessage();
                        $.setFontChoice('Amiri');
                        this.showMainDialogue();
                        this._step = 3;
                        this._frame = 0;
                    }.bind(this));
                }
            } else if (this._step === 3) {
                // Step 3: wait until Amiri comparison dialogue finished typing + 12 frames -> 02_dialogue_main.png
                if (this._messageWindow.pause && !this._messageWindow._textState && this._frame >= 12) {
                    this._step = 4;
                    this._capturing = true;
                    writeDebugLog('capturing 02_dialogue_main (Amiri comparison)');
                    writeCaptureFile('02_dialogue_main.png', function() {
                        this._capturing = false;
                        $.setFontChoice('Noto');
                        writeDebugLog('DONE ALL 5 CAPTURES');
                        if (typeof nw !== 'undefined' && nw.App) {
                            nw.App.quit();
                        } else {
                            window.close();
                        }
                    }.bind(this));
                }
            }
        };

        var _titleAutoCaptured = false;
        var _titleWaitFrames = 0;
        var _Scene_Title_update = Scene_Title.prototype.update;
        Scene_Title.prototype.update = function() {
            _Scene_Title_update.call(this);
            // Allow manual interactive test with F8
            if (Input.isTriggered('debug') || (typeof window !== 'undefined' && window._fhOpenTest)) {
                window._fhOpenTest = false;
                SceneManager.goto(Scene_FH_RTLTest);
                return;
            }
            if (autoCaptureDir && !_titleAutoCaptured && !this.isBusy() && this._commandWindow.openness === 255) {
                _titleWaitFrames++;
                if (_titleWaitFrames === 20) {
                    _titleAutoCaptured = true;
                    writeCaptureFile('01_title.png', function() {
                        SceneManager.goto(Scene_FH_RTLTest);
                    });
                }
            }
        };

        // Bind F8 key for manual opening of RTL test scene in TestMode
        if (typeof window !== 'undefined') {
            window.addEventListener('keydown', function(e) {
                if (e.keyCode === 119 && SceneManager._scene instanceof Scene_Title) {
                    window._fhOpenTest = true;
                }
            });
        }

        $.Scene_FH_RTLTest = Scene_FH_RTLTest;
    }

})(FH_ArabicRTL);
