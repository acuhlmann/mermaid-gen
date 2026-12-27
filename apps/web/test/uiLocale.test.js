import { describe, expect, it } from 'vitest';
import { getUiLocaleBundle } from '../src/i18n/getUiLocaleBundle.js';
import { resolveUiLocaleFromExplicitRequest } from '@archislop/shared';

describe('ui locale bundles', () => {
  it('returns English controls by default', () => {
    const bundle = getUiLocaleBundle('en');
    expect(bundle.controls.actions.gilfoyle).toBe('Refine');
    expect(bundle.slopitect.PROMPT_ACTION_COPY.label).toBe('Edit');
  });

  it('returns simplified Chinese controls when locale is zh-CN', () => {
    const bundle = getUiLocaleBundle('zh-CN');
    expect(bundle.controls.actions.gilfoyle).toBe('精修');
    expect(bundle.controls.radial.drillDeeper).toBe('深入挖掘');
    expect(bundle.slopitect.PROMPT_ACTION_COPY.label).toBe('编辑');
    expect(bundle.controls.advisorThinking.russ).toBe('在秀逗号');
    expect(bundle.controls.planBeat.agent).toBe('智能体');
    expect(bundle.controls.checklist.fixSelected).toBe('修复所选');
    expect(bundle.controls.contentModes.mermaidShort).toBe('架构图');
    expect(bundle.controls.contentModes.chartShort).toBe('数据图');
    expect(bundle.controls.prompt.exampleHeadline).toContain('{name}');
    expect(bundle.controls.prompt.exampleAria).toMatch(/欢迎/);
    expect(bundle.controls.insights.tipLabel).not.toBe('Slopitect Tip™');
    expect(bundle.controls.insights.phaseStep).toBe('阶段 {step}');
    expect(bundle.controls.insights.diffAdded).toBe('+{count} 新增');
    expect(bundle.controls.insights.nowStatus.stillWorking).toBe('仍在处理…');
    expect(bundle.controls.insights.goIntent.goDiagram).toBe('开始 — 图表');
    expect(bundle.controls.insights.streamFailures.generic).toMatch(/重试/);
    expect(bundle.controls.gamificationHud.xpLabel).toBe('经验');
    expect(bundle.slopitect.LEVEL_PANEL.damageQuips.idle).not.toMatch(/^No billable/);
  });

  it('returns Aussie slang controls when locale is en-AU', () => {
    const bundle = getUiLocaleBundle('en-AU');
    expect(bundle.controls.actions.gilfoyle).toBe('Refine');
    expect(bundle.controls.actions.russ).toBe('Go Mad');
    expect(bundle.controls.actions.stakeholders).toBe('The Mob');
    expect(bundle.controls.prompt.doIt).toBe('Have a go');
    expect(bundle.controls.introLocale.enAu).toBe('Aussie Slang');
    expect(bundle.controls.advisorThinking.russ).toBe('is flexing commas');
    expect(bundle.controls.appError.title).toMatch(/pear-shaped/);
    expect(bundle.slopitect.PROMPT_ACTION_COPY.label).toBe('Edit');
    expect(bundle.slopitect.STAKEHOLDERS_MUTE_COPY.stakeholdersTag).toBe('The Mob');
    expect(bundle.slopitect.LEVEL_PANEL.damageQuips.pettyMid).toMatch(/flat white/);
  });

  it('resolves explicit UI locale requests from weigh-in prompts', () => {
    expect(resolveUiLocaleFromExplicitRequest('switch UI to Chinese')).toBe('zh-CN');
    expect(resolveUiLocaleFromExplicitRequest('switch UI to Aussie slang')).toBe('en-AU');
    expect(resolveUiLocaleFromExplicitRequest('画一个登录流程图')).toBeNull();
  });

  it('returns simplified Chinese gamification flavor when locale is zh-CN', () => {
    const bundle = getUiLocaleBundle('zh-CN');
    expect(bundle.slopitect.ACHIEVEMENTS.firstSlop.title).toMatch(/首|第一|初次/);
    expect(bundle.slopitect.IDLE_TIPS[0]).not.toBe(
      'Always over-engineer. The microservices love a good Co-Design session.'
    );
    expect(bundle.slopitect.LEVEL_PANEL.ladderTitle).toBeTruthy();
    expect(bundle.slopitect.VARIANT_QUOTES.gilfoyle[0]).not.toBe(
      'That dependency exists. It was never written down.'
    );
  });

  // Guards against the variant-mastery achievements being keyed by their `id`
  // (stackOwner, …) instead of the variant key (gilfoyle, …). Mis-keying
  // adds extra ACHIEVEMENTS entries on merge — inflating the trophy total and
  // leaving the mastery copy in English.
  it.each(['zh-CN', 'zh-TW', 'en-AU'])(
    'keeps ACHIEVEMENTS keys aligned with English and translates mastery entries (%s)',
    (locale) => {
      const en = getUiLocaleBundle('en').slopitect.ACHIEVEMENTS;
      const localized = getUiLocaleBundle(locale).slopitect.ACHIEVEMENTS;
      expect(Object.keys(localized).sort()).toEqual(Object.keys(en).sort());
      const masteryVariants = [
        'gilfoyle',
        'dinesh',
        'erlich',
        'russ',
        'jared',
        'richard',
        'barker'
      ];
      expect(masteryVariants.length).toBeGreaterThan(
        0,
        'masteryVariants must not be empty — the sweep below would pass while examining nothing'
      );
      for (const variant of masteryVariants) {
        expect(localized[variant].id).toBe(en[variant].id);
        expect(localized[variant].subtitle).not.toBe(en[variant].subtitle);
      }
    }
  );

  it.each(['zh-CN', 'zh-TW'])(
    'translates phase ceremony labels for all mutation phases × stakeholders (%s)',
    (locale) => {
      const en = getUiLocaleBundle('en').slopitect.PHASE_CEREMONIES;
      const localized = getUiLocaleBundle(locale).slopitect.PHASE_CEREMONIES;
      const stakeholderVariants = [
        'gilfoyle',
        'dinesh',
        'erlich',
        'russ',
        'jared',
        'richard',
        'barker'
      ];
      const mutationPhases = [
        'analyze',
        'analyze_stream',
        'intent',
        'agent_run',
        'transform',
        'planning',
        'syntax_fixer',
        'syntax_repair',
        'style',
        'patch_retry',
        'invoke',
        'invoke_fallback',
        'repair_1',
        'repair_2'
      ];
      expect(stakeholderVariants.length).toBeGreaterThan(
        0,
        'stakeholderVariants must not be empty — the sweep below would pass while examining nothing'
      );
      expect(mutationPhases.length).toBeGreaterThan(
        0,
        'mutationPhases must not be empty — the sweep below would pass while examining nothing'
      );
      for (const phase of mutationPhases) {
        for (const variant of stakeholderVariants) {
          expect(localized[phase]?.[variant], `${locale} ${phase} × ${variant}`).toBeDefined();
          expect(localized[phase][variant]).not.toBe(en[phase][variant]);
        }
      }
    }
  );

  it.each(['zh-CN', 'zh-TW'])(
    'translates run timeline phase short labels for slot-prefixed ids (%s)',
    (locale) => {
      const en = getUiLocaleBundle('en').controls.runTimeline.phases;
      const localized = getUiLocaleBundle(locale).controls.runTimeline.phases;
      const phaseKeys = [
        'chart_invoke',
        'metaphor_invoke',
        'anything_invoke',
        'forms_transform',
        'forms_analyze',
        'forms_invoke'
      ];
      expect(phaseKeys.length).toBeGreaterThan(
        0,
        'phaseKeys must not be empty — the sweep below would pass while examining nothing'
      );
      for (const key of phaseKeys) {
        expect(localized[key], `${locale} ${key}`).toBeDefined();
        expect(localized[key]).not.toBe(en[key]);
      }
    }
  );

  it.each(['zh-CN', 'zh-TW', 'en-AU'])('translates flowchart graph-edit chrome (%s)', (locale) => {
    const en = getUiLocaleBundle('en').controls;
    const localized = getUiLocaleBundle(locale).controls;
    expect(localized.actions.connect).toBeTruthy();
    expect(localized.actions.link).toBeTruthy();
    expect(localized.actions.delete).toBeTruthy();
    expect(localized.actions.rename).toBeTruthy();
    expect(localized.graphEdit.connectHint).toBeTruthy();
    expect(localized.graphEdit.undo).toBeTruthy();
    if (locale.startsWith('zh')) {
      expect(localized.actions.connect).not.toBe(en.actions.connect);
      expect(localized.graphEdit.failed).not.toBe(en.graphEdit.failed);
    }
  });

  it.each(['zh-CN', 'zh-TW'])(
    'translates metaphor kind labels including newer kinds (%s)',
    (locale) => {
      const en = getUiLocaleBundle('en').controls.metaphor;
      const localized = getUiLocaleBundle(locale).controls.metaphor;
      expect(Object.keys(localized.kinds).sort()).toEqual(Object.keys(en.kinds).sort());
      expect(localized.reading).not.toBe(en.reading);
      expect(localized.layers).not.toBe(en.layers);
      for (const kind of ['bridge', 'cycle', 'subway', 'iceberg', 'composite']) {
        expect(localized.kinds[kind], `${locale} kinds.${kind}`).toBeTruthy();
        expect(localized.kinds[kind]).not.toBe(en.kinds[kind]);
      }
    }
  );

  // A dropped `{placeholder}` never throws — `formatLocale` simply has nothing to
  // substitute, so the personalisation silently disappears in that locale only.
  // All three had lost `{userName}` from the welcome mail/IM this way.
  it.each(['zh-CN', 'zh-TW', 'en-AU'])('keeps every {placeholder} English has (%s)', (locale) => {
    const en = getUiLocaleBundle('en');
    const localized = getUiLocaleBundle(locale);
    const tokens = (value) => (value.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(',');
    const drift = [];

    const walk = (base, loc, path) => {
      if (typeof base === 'string') {
        if (typeof loc === 'string' && tokens(base) !== tokens(loc)) {
          drift.push(`${path}: en[${tokens(base)}] ${locale}[${tokens(loc)}]`);
        }
        return;
      }
      if (Array.isArray(base) && Array.isArray(loc)) {
        for (let i = 0; i < Math.min(base.length, loc.length); i += 1) {
          walk(base[i], loc[i], `${path}[${i}]`);
        }
        return;
      }
      if (base && typeof base === 'object' && loc && typeof loc === 'object') {
        for (const key of Object.keys(base)) walk(base[key], loc[key], `${path}.${key}`);
      }
    };
    for (const section of ['controls', 'slopitect', 'office']) {
      walk(en[section], localized[section], section);
    }
    expect(drift, drift.join('\n')).toEqual([]);
  });

  // `entryPointers` is an array, and arrays *replace* on merge — so a tour step
  // added to English is silently absent from any locale that predates it, and
  // `useEntryDeskFlow` derives its step list from this copy. en-AU had shipped a
  // five-step tour with no `selection` beat for exactly that reason.
  it.each(['zh-CN', 'zh-TW', 'en-AU'])(
    'walks the same desk-tour steps as English, in the same order (%s)',
    (locale) => {
      const ids = (bundle) => bundle.controls.prompt.entryPointers.map((pointer) => pointer.id);
      expect(ids(getUiLocaleBundle(locale))).toEqual(ids(getUiLocaleBundle('en')));
    }
  );

  it.each(['zh-CN', 'zh-TW'])('translates the first-run desk tour (%s)', (locale) => {
    const en = getUiLocaleBundle('en').controls.prompt;
    const localized = getUiLocaleBundle(locale).controls.prompt;
    expect(localized.entryIntro.body).not.toBe(en.entryIntro.body);
    expect(localized.renderAsHint).not.toBe(en.renderAsHint);
    for (const key of ['next', 'skip', 'done', 'deskEyebrow']) {
      expect(localized.entryTour[key], `${locale} entryTour.${key}`).not.toBe(en.entryTour[key]);
    }
    for (const [index, pointer] of en.entryPointers.entries()) {
      expect(localized.entryPointers[index].text, `${locale} pointer ${pointer.id}`).not.toBe(
        pointer.text
      );
    }
  });
});
