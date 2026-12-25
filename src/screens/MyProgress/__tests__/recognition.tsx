/**
 * Awards, certificates and "progress" in both designs: the one switch
 * (services/recognition), the kids My progress page and badge, and the percent
 * on the kids subject, course, module and library cards.
 *
 * Renders the REAL screens, hooks and cards with the data they are fed stood in
 * for. Plain script run by `tsx` (package.json `test:recognition`). Exits
 * non-zero on the first failure.
 */
import {
  act,
  assert,
  Box,
  check,
  done,
  extra,
  h,
  Pass,
  real,
  render,
  services,
  state,
  THEME,
} from '../../../components/ui/__tests__/a11yHarness';
import type { ReactTestRenderer } from '../../../components/ui/__tests__/a11yHarness';
import React from 'react';
import kidsTokens from '../../../themes/tokens/kids';
import corporateTokens from '../../../themes/tokens/corporate';
import { normaliseAwardsOverview } from '../awards/awardsLogic';
import { normaliseCertificatesOverview } from '../certificates/certificatesLogic';

const KHMER_MODULE = 'រាប់លេខ';
const KHMER_PROGRAMME = 'គណិតវិទ្យា';
const KHMER_DESCRIPTION = 'រៀនរាប់ពីមួយដល់ដប់';

const world = {
  design: 'kids',
  width: 390,
  outcome: 'ok' as 'ok' | 'unsupported',
  calls: [] as string[],
  awardsChecks: [] as boolean[],
  awards: undefined as any,
  certificates: undefined as any,
  sheet: undefined as any,
  summary: undefined as any,
  id: '',
};

const useTheTheme = (tokens: any) =>
  Object.assign(THEME, tokens, {
    breakpoints: { DEFAULT_MIN_WIDTH: 768, SIDEBAR_MIN_WIDTH: 1280 },
    layouts: { pageHorizontalPadding: 20, pageVerticalPadding: 20, tiny: 4, small: 8, medium: 12, large: 16, xlarge: 24 },
    fontSizes: { caption: 12, eyebrow: 10, subtitle: 18, h1: 40, h2: 32, h4: 28, h5: 16, h6: 20 },
    lineHeights: { h4: 40, h6: 24 },
  });
const useDesignNow = () => ({ design: world.design, isCorporate: world.design === 'corporate' });
const setDesign = (design: 'kids' | 'corporate') => {
  world.design = design;
  state.isCorporate = design === 'corporate';
  useTheTheme(design === 'corporate' ? corporateTokens : kidsTokens);
};

const profile = { studentid: 's1', studentfirstname: 'Ann', studentlastname: 'Lee' };
extra['./hooks/useDesign'] = { __esModule: true, default: useDesignNow };
extra['./useNavShell'] = { __esModule: true, default: () => ({ usesTabletType: false }) };
extra['@/redux'] = {
  __esModule: true,
  useAppSelector: (select: (s: unknown) => unknown) => select({ setting: { language: state.language } }),
  useAppDispatch: () => () => undefined,
};
extra['@/redux/slices'] = {
  __esModule: true,
  getSelectedLanguage: (s: { setting: { language: string } }) => s.setting.language,
  getSelectedCourse: () => ({ gradeid: 'G1' }),
  getSelectedSubject: () => ({ curriculumid: 'c1' }),
  getSelectedUnit: () => ({ levelid: 'L1' }),
  getProfile: () => profile,
  getStudentAwards: () => () => (world.awards ? { overview: world.awards, seenAwardIds: [] } : undefined),
  getStudentCertificates: () => () =>
    world.certificates ? { overview: world.certificates, seenCertificateIds: [] } : undefined,
  getAwardSheet: () => world.sheet,
  liveAwardSheetIds: (sheet: any) => sheet?.queue.map((q: any) => q.awardId) ?? [],
  AwardsActions: { markAwardsSeen: () => ({}) },
  CertificatesActions: { markCertificatesSeen: () => ({}) },
  AwardSheetActions: { clearAwardSheet: () => ({}), dropExpiredAwardSheet: () => ({}) },
  SelectionActions: {},
};
extra['../api/ApiContext'] = { __esModule: true, useApi: () => ({}) };
extra['../awards'] = {
  __esModule: true,
  fetchAndStoreAwards: async () => (world.calls.push('awards'), world.outcome),
  refreshAwardsAfterResult: () => undefined,
};
extra['../certificates'] = {
  __esModule: true,
  fetchAndStoreCertificates: async () => (world.calls.push('certificates'), world.outcome),
};
extra['../awardsFlow'] = {
  __esModule: true,
  saveResultThenAwards: async (args: { enabled: boolean }) => (world.awardsChecks.push(args.enabled), { synced: true }),
};
extra['../pendingResults'] = { __esModule: true, submitResult: async () => ({ synced: true }) };
extra['./useCachedQuestions'] = {
  __esModule: true,
  default: () => ({ fetch: () => undefined, isFetching: false, questions: [], status: 'ready' }),
};
extra['expo-router'] = {
  __esModule: true,
  router: { navigate: () => undefined },
  Redirect: () => null,
  useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  useLocalSearchParams: () => ({ gradeid: 'G1', curriculumid: 'c1', id: world.id }),
  useNavigation: () => ({ setOptions: () => undefined }),
};
extra['react-native-svg'] = {
  __esModule: true,
  default: (p: any) => h('svg', p),
  Circle: (p: any) => h('circle', p),
  Path: (p: any) => h('path', p),
  Polygon: (p: any) => h('polygon', p),
};
extra['@expo/vector-icons'] = { __esModule: true, MaterialIcons: () => null };
const weights = { normal: 'Regular', semi: 'SemiBold', bold: 'Bold' };
extra['@/constants'] = {
  __esModule: true,
  familyWeights: {
    Poppins: weights,
    NotoSansKhmer: weights,
    Inter: weights,
    SpaceGrotesk: weights,
    JetBrainsMono: weights,
  },
  ProgressCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, primary: c.highlight })),
  DashboardCardColors: kidsTokens.colors.cards.map(c => ({ background: c.light, foreground: c.primary, primary: c.highlight, image: 1 })),
  ModulePictures: [1],
  LessonPictures: [1],
};
extra['@/assets_edtech'] = { __esModule: true, Icons: { Bush: () => null } };
extra['@/transforms/Content'] = { __esModule: true, carryContent: () => ({}) };
const Bar = () => null;
extra['@/components/ui'] = {
  __esModule: true,
  AppButton: (p: any) => h('button', { onClick: p.onPress }, p.label),
  ProgressBar: Bar,
  EyebrowText: Pass,
  CorporateCardGrid: () => null,
  AppTextField: () => null,
};
extra['@/components'] = {
  __esModule: true,
  ProgressRing: Pass,
  ProgressCard: real('../../ProgressCard'),
  DashboardCard: real('../../DashboardCard'),
  CurriculumCard: () => null,
  DefaultBackgroundImage: () => null,
  EyebrowText: Pass,
  LayoutScrollView: Pass,
  CorporateCardGrid: () => null,
  SizedBox: Box,
};

// The harness fixes the window at 390; the page and the lists are also tried wide.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const Module = require('node:module');
const load = Module._load;
Module._load = function (request: string, ...rest: unknown[]) {
  const loaded = load.call(this, request, ...rest);
  if (request === 'react-native')
    return new Proxy(loaded, {
      get: (t, k) => (k === 'useWindowDimensions' ? () => ({ width: world.width, height: 800 }) : t[k]),
    });
  return loaded;
};

Object.assign(services, {
  useDesign: useDesignNow,
  useTypeRole: (role: string) => ({ fontFamily: 'f', ...(THEME as any).typeScale[state.language].phone[role] }),
  useAuth: () => ({ profile }),
  useFontForText: () => () => 'f',
  useConnectivity: () => ({ isOffline: false }),
  useProgressSummary: () => ({ summary: world.summary, loading: false, error: false, isStale: false, refresh: () => undefined }),
});
useTheTheme(kidsTokens);

const useAwardsOverview = require('../../../services/hooks/useAwardsOverview').default;
const useCertificatesOverview = require('../../../services/hooks/useCertificatesOverview').default;
const usePractice = require('../../../services/hooks/usePractice').default;
const useQuiz = require('../../../services/hooks/useQuiz').default;
services.useAwardsOverview = useAwardsOverview;
services.useCertificatesOverview = useCertificatesOverview;
const { RECOGNITION_DESIGNS, showsRecognition } = require('../../../services/recognition');
const AwardBadgeModule = require('../awards/AwardBadge');
const AwardBadge = AwardBadgeModule.default;
const MyProgressScreen = require('../MyProgressScreen').default;
const MyProgressSection = require('../Components/MyProgressSection').default;
const AwardEarnedSheet = require('../awards/AwardEarnedSheet').default;
const AwardDetailScreen = require('../awards/AwardDetailScreen').default;
const CertificateDetailScreen = require('../certificates/CertificateDetailScreen').default;
const AwardsSection = require('../awards/AwardsSection').default;
const CertificatesSection = require('../certificates/CertificatesSection').default;

const flat = (style: unknown): Record<string, any> =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flat)) : ((style as object) ?? {});
const hosts = (r: ReactTestRenderer, type: string) => r.root.findAll(n => n.type === type);
const texts = (r: ReactTestRenderer) =>
  r.root
    .findAll(n => typeof n.type === 'string')
    .flatMap(n => n.children.filter((c): c is string => typeof c === 'string'));
const styleOf = (r: ReactTestRenderer, text: string) =>
  flat(r.root.findAll(n => typeof n.type === 'string' && n.children[0] === text)[0].props.style);
const byTestId = (r: ReactTestRenderer, id: string) =>
  r.root.findAll(n => typeof n.type === 'string' && n.props['data-testid'] === id);
const settle = () => act(async () => new Promise<void>(resolve => setImmediate(resolve)));
const hex = (c: string): string => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c);
  return m ? '#' + [m[1], m[2], m[3]].map(v => Number(v).toString(16).padStart(2, '0')).join('').toUpperCase() : c.toUpperCase();
};
const luminance = (color: string) => {
  const [r, g, b] = [1, 3, 5]
    .map(i => parseInt(color.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const awards = normaliseAwardsOverview('s1', {
  curricula: [
    {
      curid: 'c1',
      curriculumname: KHMER_PROGRAMME,
      recognition: { level: 'award' },
      grades: [
        {
          gradeid: 'G1',
          gradename: 'ថ្នាក់ទី ១',
          levels: [
            { levelid: 'L1', levelname: KHMER_MODULE, levelorder: 1, progress: 100, award: { studentawardid: 'a1', earnedat: '2026-12-01T00:00:00.000Z' } },
            { levelid: 'L2', levelname: 'Shapes', levelorder: 2, progress: 30 },
          ],
        },
      ],
    },
  ],
});
const certificates = normaliseCertificatesOverview('s1', {
  curricula: [
    {
      curriculumid: 'c1',
      curriculumname: KHMER_PROGRAMME,
      items: [
        {
          scope: 'level', scopeid: 'L1', name: KHMER_MODULE, status: 'issued', reasons: [],
          certificate: { certificateid: 'cert-1', shortcode: 'ABCD-1234', issuedat: '2026-12-01T00:00:00.000Z' },
        },
      ],
    },
  ],
});
const summaryWith = (percent: number) => ({
  studentId: 's1',
  fetchedAt: Date.now(),
  overallPercent: 0,
  lessonsCompleted: 0,
  lessonsTotal: 5,
  levelsCompleted: 0,
  levelsTotal: 2,
  levelsPercent: 0,
  curricula: [
    {
      curriculumId: 'c1', name: KHMER_PROGRAMME, percent: 0, lessonsCompleted: 0, lessonsTotal: 5,
      levelsCompleted: 0, levelsTotal: 2, currentLevel: null,
      grades: [{ gradeId: 'G1', percent: 0, levels: [{ levelId: 'L1', percent }] }],
    },
  ],
});

/** Mounts the four hooks and hands back what they gave. */
function mountHooks() {
  const box: any = {};
  const Probe = () => {
    box.awards = useAwardsOverview();
    box.certificates = useCertificatesOverview();
    box.practice = usePractice('lesson-1');
    box.quiz = useQuiz('quiz-1');
    return null;
  };
  render(h(Probe));
  return box;
}
const sheetUp = () => {
  world.sheet = { studentId: 's1', queue: [{ awardId: 'a1', expiresAt: Date.now() + 60000 }] };
  return render(h(AwardEarnedSheet));
};
const reset = () => {
  setDesign('kids');
  world.width = 390;
  world.outcome = 'ok';
  world.calls = [];
  world.awardsChecks = [];
  world.awards = awards;
  world.certificates = undefined;
  world.sheet = undefined;
  world.summary = summaryWith(40);
  world.id = '';
  state.language = 'en';
};
const page = async () => {
  const r = render(h(MyProgressScreen));
  await settle();
  return r;
};

async function main() {
  check('both designs have awards and certificates; an unknown design has none', () => {
    assert.equal(showsRecognition('kids'), true);
    assert.equal(showsRecognition('corporate'), true);
    assert.equal(showsRecognition('plain'), false);
  });

  for (const design of ['kids', 'corporate'] as const) {
    reset();
    setDesign(design);
    const box = mountHooks();
    await settle();
    await box.practice.saveResult({ starttime: 1 });
    await box.quiz.saveResult({ starttime: 1 });
    const sheet = sheetUp();
    check(`${design}: both overviews are asked for, results check awards, and the sheet opens`, () => {
      assert.deepEqual([...world.calls].sort(), ['awards', 'certificates']);
      assert.deepEqual(world.awardsChecks, [true, true]);
      assert.equal(hosts(sheet, 'modal').length, 1);
    });

    reset();
    setDesign(design);
    const at = RECOGNITION_DESIGNS.indexOf(design);
    RECOGNITION_DESIGNS.splice(at, 1);
    const off = mountHooks();
    await settle();
    await act(async () => {
      await off.awards.refresh();
      await off.certificates.refresh();
    });
    await off.practice.saveResult({ starttime: 1 });
    await off.quiz.saveResult({ starttime: 1 });
    const closed = sheetUp();
    world.certificates = certificates;
    const bare = await page();
    check(`${design} taken off the list: no request, no check, no sheet, no section`, () => {
      assert.deepEqual(world.calls, []);
      assert.deepEqual(world.awardsChecks, [false, false]);
      assert.equal(hosts(closed, 'modal').length, 0);
      assert.equal(byTestId(bare, 'awards-section').length, 0);
      assert.equal(byTestId(bare, 'certificates-section').length, 0);
    });
    RECOGNITION_DESIGNS.splice(at, 0, design);
  }

  // ------------------------------------------- a saved copy, with the design on and off
  for (const design of ['kids', 'corporate'] as const) {
    for (const on of [true, false]) {
      reset();
      setDesign(design);
      world.certificates = certificates;
      const at = RECOGNITION_DESIGNS.indexOf(design);
      if (!on) RECOGNITION_DESIGNS.splice(at, 1);
      const box = mountHooks();
      await settle();
      world.id = 'a1';
      const award = render(h(AwardDetailScreen));
      world.id = 'cert-1';
      const certificate = render(h(CertificateDetailScreen));
      await settle();
      if (!on) RECOGNITION_DESIGNS.splice(at, 0, design);
      check(`${design}, ${on ? 'on' : 'off'} the list: a saved overview is ${on ? '' : 'not '}given out and drawn`, () => {
        assert.equal(box.awards.overview, on ? awards : undefined);
        assert.equal(box.certificates.overview, on ? certificates : undefined);
        assert.deepEqual(box.awards.seenAwardIds, on ? [] : null);
        assert.deepEqual(box.certificates.seenCertificateIds, on ? [] : null);
        assert.equal(texts(award).includes('awards.notFound'), !on);
        assert.equal(texts(award).includes(KHMER_PROGRAMME), on);
        assert.equal(texts(certificate).includes('certificates.notFound'), !on);
        assert.equal(texts(certificate).includes('ABCD-1234'), on);
      });
    }
  }

  reset();
  world.certificates = certificates;
  const full = await page();
  check('kids My progress shows the awards and certificates sections with their data', () => {
    assert.equal(byTestId(full, 'awards-section').length, 1);
    assert.equal(byTestId(full, 'certificates-section').length, 1);
    assert.equal(byTestId(full, 'award-row-a1').length, 1);
    assert.equal(byTestId(full, 'certificate-card-cert-1').length, 1);
  });

  reset();
  world.awards = undefined;
  world.outcome = 'unsupported';
  const old = await page();
  check('kids My progress: a server without these pages (404) hides both sections quietly', () => {
    assert.deepEqual([...world.calls].sort(), ['awards', 'certificates']);
    assert.equal(byTestId(old, 'awards-section').length, 0);
    assert.equal(byTestId(old, 'certificates-section').length, 0);
    assert.equal(texts(old).filter(s => /^(awards|certificates)\./.test(s)).length, 0);
  });

  for (const width of [390, 1024, 1280]) {
    reset();
    world.width = width;
    const kids = await page();
    check(`kids at ${width}: the page leaves the title to the header bar`, () => {
      assert.equal(texts(kids).filter(s => s === 'screen.myProgress.title').length, 0);
    });
  }
  reset();
  setDesign('corporate');
  world.width = 1024;
  const wide = await page();
  check('corporate at 1024: the page keeps its own title', () => {
    assert.equal(texts(wide).filter(s => s === 'screen.myProgress.title').length, 1);
  });

  for (const [design, size] of [['kids', 14], ['corporate', 12]] as const) {
    reset();
    setDesign(design);
    const r = render(
      h(MyProgressSection, { loading: false, error: true, isStale: false, onRetry: () => undefined, studentName: 'Ann', variant: 'phone' }),
    );
    check(`${design}: the small error text is ${size}`, () => {
      assert.equal(styleOf(r, 'screen.myProgress.loadError').fontSize, `${size}px`);
    });
  }

  reset();
  setDesign('corporate');
  state.language = 'km';
  const khmer = render(
    h(MyProgressSection, { loading: false, error: true, isStale: false, onRetry: () => undefined, studentName: 'Ann', variant: 'phone' }),
  );
  check('corporate in Khmer: the small error text keeps its own 13 on 21', () => {
    const style = styleOf(khmer, 'screen.myProgress.loadError');
    assert.equal(style.fontSize, '13px');
    assert.equal(style.lineHeight, '21px');
  });

  // ---------------------------------------------------------------- buttons
  /** The pressable a text sits in: the nearest host node above it that takes a press. */
  const buttonOf = (r: ReactTestRenderer, text: string) => {
    let node: any = r.root.findAll(n => typeof n.type === 'string' && n.children[0] === text)[0];
    while (node && !(typeof node.type === 'string' && flat(node.props.style).minHeight)) node = node.parent;
    assert.ok(node, `a sized button around "${text}"`);
    return flat(node.props.style);
  };
  const failed = { seenAwardIds: null, seenCertificateIds: null, studentName: 'Ann', loading: false, error: true, isStale: false, onRetry: () => undefined };
  const threeRows = () => {
    const base = summaryWith(0);
    return { ...base, curricula: ['c1', 'c2', 'c3', 'c4', 'c5'].map(id => ({ ...base.curricula[0], curriculumId: id })) };
  };
  for (const design of ['kids', 'corporate'] as const) {
    reset();
    setDesign(design);
    const tokens = design === 'kids' ? kidsTokens : corporateTokens;
    // Unusual numbers, so only the theme can have supplied them.
    Object.assign(THEME, { button: { ...tokens.button, radius: 7, height: { lg: 70, md: 61, sm: 50 } } });
    const kids = design === 'kids';
    const awardsRetry = render(h(AwardsSection, failed));
    const certificatesRetry = render(h(CertificatesSection, failed));
    const progressRetry = render(
      h(MyProgressSection, { loading: false, error: true, isStale: false, onRetry: () => undefined, studentName: 'Ann', variant: 'phone' }),
    );
    const viewAll = render(
      h(MyProgressSection, { summary: threeRows(), loading: false, error: false, isStale: false, onRetry: () => undefined, studentName: 'Ann', variant: 'phone' }),
    );
    const open = render(h(CertificatesSection, { ...failed, error: false, overview: certificates }));
    check(`${design}: the buttons of My progress, awards and certificates take their height from the theme`, () => {
      assert.equal(buttonOf(awardsRetry, 'awards.retry').minHeight, '61px');
      assert.equal(buttonOf(certificatesRetry, 'certificates.retry').minHeight, '61px');
      assert.equal(buttonOf(progressRetry, 'screen.myProgress.retry').minHeight, '61px');
      assert.equal(buttonOf(viewAll, 'screen.myProgress.viewAll').minHeight, '61px');
      const style = buttonOf(open, 'certificates.open');
      assert.equal(style.minHeight, '61px');
      assert.equal(style.borderTopLeftRadius, '7px');
    });
    check(`${design}: Retry in awards and certificates is ${kids ? 'as wide as it is tall' : 'as wide as its word'}`, () => {
      assert.equal(buttonOf(awardsRetry, 'awards.retry').minWidth, kids ? '61px' : undefined);
      assert.equal(buttonOf(certificatesRetry, 'certificates.retry').minWidth, kids ? '61px' : undefined);
    });
  }

  // ---------------------------------------------------------------- bar heights
  for (const design of ['kids', 'corporate'] as const) {
    reset();
    setDesign(design);
    // An unusual height, so only the theme can have supplied it.
    Object.assign(THEME, { progressBar: { ...THEME.progressBar, height: 11 } });
    const heights = (r: ReactTestRenderer) => r.root.findAllByType(Bar as any).map(n => n.props.height);
    const overall = render(
      h(MyProgressSection, { summary: summaryWith(0), loading: false, error: false, isStale: false, onRetry: () => undefined, studentName: 'Ann', variant: 'phone' }),
    );
    const earnable = render(h(AwardsSection, { seenAwardIds: [], loading: false, error: false, isStale: false, onRetry: () => undefined, overview: awards }));
    check(`${design}: ${design === 'kids' ? 'every bar is the theme\'s height' : 'the bars keep their heights of 6, 6 and 5'}`, () => {
      assert.deepEqual(heights(overall), design === 'kids' ? [11, 11, 11] : [6, 6, 5]);
      assert.ok(heights(earnable).length > 0);
      assert.deepEqual([...new Set(heights(earnable))], [design === 'kids' ? 11 : 6]);
    });
  }

  // ---------------------------------------------------------------- 80% mark
  for (const design of ['kids', 'corporate'] as const) {
    reset();
    setDesign(design);
    const r = render(h(AwardsSection, { ...failed, error: false, overview: awards }));
    const mark = flat(byTestId(r, 'award-progress-L2-mark')[0].props.style);
    check(`${design} 80% mark: its middle is at 80%, to the pixel`, () => {
      assert.equal(mark.left, '80%');
      assert.equal(parseFloat(mark.marginLeft), -parseFloat(mark.width) / 2);
    });
    if (design === 'kids') {
      check('kids 80% mark: ink between two white edges, one of which shows on either part of the bar', () => {
        assert.equal(mark.width, '4px');
        assert.equal(mark.borderLeftWidth, '1px');
        assert.equal(mark.borderRightWidth, '1px');
        assert.equal(hex(mark.borderLeftColor), kidsTokens.colors.surface);
        assert.equal(hex(mark.backgroundColor), kidsTokens.colors.onBackground);
        // Ink on the white track, the white edges on the blue fill.
        assert.ok(contrast(hex(mark.backgroundColor), kidsTokens.colors[kidsTokens.progressBar.track]) >= 3);
        assert.ok(contrast(hex(mark.borderLeftColor), kidsTokens.colors[kidsTokens.progressBar.fill]) >= 3);
      });
    } else {
      check('corporate 80% mark is the plain 2px line', () => {
        assert.equal(mark.width, '2px');
        assert.equal(mark.borderLeftWidth, '0px');
      });
    }
  }

  // ---------------------------------------------------------------- the learner
  for (const design of ['kids', 'corporate'] as const) {
    reset();
    setDesign(design);
    const r = render(
      h(MyProgressSection, { loading: false, error: false, isStale: false, onRetry: () => undefined, studentName: 'Sok Dara', variant: 'phone' }),
    );
    check(`${design}: ${design === 'kids' ? 'a picture of the learner, no initials' : 'the initials, no picture'}`, () => {
      const picture = r.root.findAll(n => n.type === 'img' && n.props.testID === 'learner-picture');
      assert.equal(picture.length, design === 'kids' ? 1 : 0);
      if (picture.length) assert.equal(picture[0].props['aria-hidden'], true);
      assert.equal(texts(r).includes('SD'), design === 'corporate');
    });
  }

  // ---------------------------------------------------------------- badge
  reset();
  const colors: string[] = [];
  const Colors = () => {
    for (let i = 0; i < 5; i += 1) colors[i] = AwardBadgeModule.useBadgeColor(i);
    return null;
  };
  render(h(Colors));
  const kidsColors = [...colors];
  setDesign('corporate');
  render(h(Colors));
  check('corporate: the fifth ring colour stays the secondary', () => {
    assert.notEqual(corporateTokens.colors.secondary, corporateTokens.colors.warningText);
    assert.equal(colors[4], corporateTokens.colors.secondary);
  });
  setDesign('kids');
  colors.splice(0, 5, ...kidsColors);
  check('kids: the fifth ring colour is the warning brown', () => {
    assert.equal(colors[4], kidsTokens.colors.warningText);
  });
  check('kids: the five ring colours are all different', () => {
    assert.equal(new Set(colors).size, 5, colors.join(' '));
  });
  check('kids: every ring colour reaches 3:1 on the white disc', () => {
    assert.equal(colors.length, 5);
    for (const color of colors) assert.ok(contrast(color, kidsTokens.colors.surface) >= 3, color);
  });

  const badge = (earned: boolean) => render(h(AwardBadge, { number: 3, earned, color: '#16729A', size: 100 }));
  check('kids badge: the rosette, its colour only when earned, confetti only when new', () => {
    const inColour = (r: ReactTestRenderer) => [...hosts(r, 'path'), ...hosts(r, 'circle')].filter(n => n.props.fill === '#16729A').length;
    assert.ok(inColour(badge(true)) > 0);
    assert.equal(inColour(badge(false)), 0);
    assert.equal(hosts(badge(true), 'polygon').length, 0);
    const fresh = render(h(AwardBadge, { number: 3, earned: true, isNew: true, color: '#16729A' }));
    assert.ok(hosts(fresh, 'circle').length > hosts(badge(true), 'circle').length);
  });
  // The learner has not seen award a1 (`seenAwardIds` is empty).
  const plain = hosts(badge(true), 'circle').length;
  const list = byTestId(await page(), 'award-row-a1')[0];
  const sheet = sheetUp();
  check('kids: a new award has its confetti in the list and on its sheet', () => {
    assert.ok(list.findAll(n => n.type === 'circle').length > plain);
    assert.ok(hosts(sheet, 'circle').length > plain);
  });
  reset();
  check('corporate badge is still the hexagon', () => {
    setDesign('corporate');
    const r = badge(true);
    assert.equal(hosts(r, 'circle').length, 0);
    assert.equal(hosts(r, 'polygon')[0].props.fill, '#16729A');
    assert.equal(hex(styleOf(r, '3').color), corporateTokens.colors.onPrimary);
  });

  // ---------------------------------------------------------------- cards
  const unit = {
    levelid: 'L1', levelname: KHMER_MODULE, leveldescription: KHMER_DESCRIPTION, progress: 90,
    textLanguage: { levelname: 'km', leveldescription: 'km' },
  };
  const subject = {
    curriculumid: 'c1', curriculumname: KHMER_MODULE, curriculumdescription: KHMER_DESCRIPTION, progress: 90,
    textLanguage: { curriculumname: 'km', curriculumdescription: 'km' },
  };
  const course = {
    gradeid: 'G1', gradename: KHMER_MODULE, gradedescription: KHMER_DESCRIPTION, progress: 90,
    textLanguage: { gradename: 'km', gradedescription: 'km' },
  };
  // The lists read this when they render, so a check can change what they hold.
  const data = { units: [unit] as any[], subjects: [subject] as any[], courses: [course] as any[] };
  services.useFont = require('../../../services/hooks/useFont').default;
  services.useTypeRole = require('../../../services/hooks/useTypeRole').default;
  services.useUnit = () => ({ fetch: () => undefined, clear: () => undefined, units: data.units, selectUnit: async () => undefined });
  services.useSubject = () => ({ fetch: () => undefined, subjects: data.subjects, selectSubject: async () => undefined });
  services.useCourse = () => ({ fetch: () => undefined, clear: () => undefined, courses: data.courses, selectCourse: async () => undefined });
  services.useLibrary = () => ({
    curricula: [{ curriculumid: 'c1', curriculumname: 'P', grades: [{ gradeid: 'G1', gradename: 'G', levels: data.units.map(u => ({ ...u, number_lessons: 5, number_completed_lessons: 0 })) }] }],
    isLoading: false, isEmpty: false, isUnavailable: false, hasEntry: true,
  });
  const LibraryScreen = require('../../Library/LibraryScreen').default;

  /** A summary holding these rows, in the order given: [id, percent]. */
  type Rows = [string, number][];
  const rowsOf = {
    curriculum: (rows: Rows) => rows.map(([curriculumId, percent]) => ({ ...summaryWith(0).curricula[0], curriculumId, percent, grades: [] })),
    grade: (rows: Rows) => [{ ...summaryWith(0).curricula[0], grades: rows.map(([gradeId, percent]) => ({ gradeId, percent, levels: [] })) }],
    level: (rows: Rows) => [{ ...summaryWith(0).curricula[0], grades: [{ gradeId: 'G1', percent: 0, levels: rows.map(([levelId, percent]) => ({ levelId, percent })) }] }],
  };
  const summaryOf = (curricula: unknown[]) => ({ ...summaryWith(0), curricula });
  const lists = [
    ['subject', require('../../SubjectSelection/SubjectSelectionScreen').default, 'dashboard', 'curriculum', ['c1', 'c2']],
    ['course', require('../../CourseSelection/CourseSelectionScreen').default, 'dashboard', 'grade', ['G1', 'G2']],
    ['module', require('../../UnitSelection/UnitSelectionScreen').default, 'progress', 'level', ['L1', 'L2']],
    ['library', LibraryScreen, 'progress', 'level', ['L1', 'L2']],
  ] as const;
  const percents = (r: ReactTestRenderer) => texts(r).filter(s => s.includes('%'));
  const widths = (r: ReactTestRenderer, card: string) => byTestId(r, `${card}-card-bar`).map(n => flat(n.props.style).width);
  for (const [name, Screen, card, level, [first, second]] of lists) {
    reset();
    world.summary = summaryOf(rowsOf[level]([[first, 40]]));
    const one = render(h(Screen));
    check(`kids ${name} card: the summary's percent, not the server's, with its bar`, () => {
      assert.deepEqual(percents(one), ['screen.level.progressLabel 40%']);
      assert.deepEqual(widths(one, card), ['40%']);
    });
    check(`kids ${name} card: a Khmer name and description are set in the Khmer font in an English interface`, () => {
      assert.equal(styleOf(one, KHMER_MODULE).fontFamily, 'NotoSansKhmerBold');
      assert.equal(styleOf(one, KHMER_DESCRIPTION).fontFamily, 'NotoSansKhmerRegular');
    });
    for (const [why, summary] of [
      ['no summary', undefined],
      ['an empty summary', summaryOf([])],
      ['rows, but none for it', summaryOf(rowsOf[level]([['other', 55]]))],
    ] as const) {
      reset();
      world.summary = summary;
      const none = render(h(Screen));
      check(`kids ${name} card: ${why}, no line and no bar`, () => {
        assert.ok(texts(none).includes(KHMER_MODULE));
        assert.deepEqual(percents(none), []);
        assert.deepEqual(widths(none, card), []);
      });
    }
    reset();
    data.units = [unit, { ...unit, levelid: 'L2' }];
    data.subjects = [subject, { ...subject, curriculumid: 'c2' }];
    data.courses = [course, { ...course, gradeid: 'G2' }];
    // The rows come in the opposite order to the cards.
    world.summary = summaryOf(rowsOf[level]([[second, 70], [first, 40]]));
    const two = render(h(Screen));
    data.units = [unit];
    data.subjects = [subject];
    data.courses = [course];
    check(`kids ${name} cards: each shows its own percent, whatever the order of the rows`, () => {
      assert.deepEqual(percents(two), ['screen.level.progressLabel 40%', 'screen.level.progressLabel 70%']);
      assert.deepEqual(widths(two, card), ['40%', '70%']);
    });
  }
  for (const [width, columns] of [[390, 1], [768, 2], [1280, 3]]) {
    reset();
    world.width = width;
    const r = render(h(LibraryScreen));
    check(`kids library at ${width}: ${columns} column(s), in a scrolling list`, () => {
      const list = r.root.findAll(n => typeof n.props.numColumns === 'number')[0];
      assert.equal(list.props.numColumns, columns);
    });
  }

  done();
}
main().catch(e => {
  console.error(e);
  process.exit(1);
});
