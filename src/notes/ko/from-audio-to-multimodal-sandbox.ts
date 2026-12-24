import { AUDIO_TASK_COUNT, AUDIO_TASK_SCORES, PASSING_SCORE, VIDEO_TASK_COUNT, type ReadyPerceptionBenchmark } from '../../lib/perceptionNoteBenchmark'
import { missingRecords } from './shared'

const formatSeconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)}초`
const formatModel = (model: string) => model.replace(/^gpt/, 'GPT')

export const resolved = (benchmark: ReadyPerceptionBenchmark) => {
  const { exp011, exp012, exp026, architecture, interpretation } = benchmark
  const exp012Audio = architecture.exp012.preprocessors[0]
  const exp026Video = architecture.exp026.preprocessors[1]
  const total = exp011.information.total
  const successSequence = benchmark.rows.map((row) => row.information.success).join('개, ')

  return {
    metrics: [
      { value: `${AUDIO_TASK_COUNT}개`, label: '소리 파일이 딸린 과제', note: '듣는 모델을 쓸 수 있음' },
      { value: `${VIDEO_TASK_COUNT}개`, label: '영상 파일이 딸린 과제', note: '보는 단계를 쓸 수 있음' },
      { value: `${total - AUDIO_TASK_COUNT - VIDEO_TASK_COUNT}개`, label: '둘 다 없는 과제', note: '듣거나 볼 것이 없음' },
    ],
    hero: {
      alt: `세 실험을 나란히 놓은 그림. ${exp011.shortId}은 도구만 알려 주고 정보 산업 과제 ${total}개 중 ${exp011.information.success}개 성공, ${exp012.shortId}는 소리를 듣는 모델을 더해 ${exp012.information.success}개 성공, ${exp026.shortId}은 소리도 듣고 영상도 보게 하면서 모델과 실행 방식까지 바꿔 ${exp026.information.success}개 성공`,
    },
    sections: {
      'perception-baseline': {
        paragraphs: [
          `${exp011.shortId}은 모델에게 쓸 수 있는 도구를 알려 주면, 전에는 오류로 끝나던 과제가 나아지는지 본 실험입니다. 음질이 높은 녹음 파일(24비트 WAV)을 열지 못하는 것이 그런 오류의 한 예였습니다. 그래서 코드를 돌리는 우리 서버에 여러 도구를 설치하고, 지시문에 그 목록과 사용법을 적어 줬습니다.`,
          `그래도 모델이 소리를 들은 것은 아닙니다. 우리 프로그램은 엑셀이나 워드 파일의 내용은 글로 뽑아 모델에게 보여 주지만, 소리 파일은 이름과 크기만 알려 줍니다.`,
          `그런데도 정보 산업 과제 ${total}개 중 ${exp011.information.success}개가 "성공"으로 기록됐습니다. 이때는 코드가 오류 없이 끝나고 파일이 하나라도 나오면 성공으로 적었기 때문입니다. 과제가 요구한 종류의 파일인지는 확인하지 않았습니다. 모델이 자기 결과물에 점수를 매기는 자체 점검에서도 소리 파일은 이름과 크기만 보였습니다. 그러니 이 숫자는 완성된 소리가 제대로 됐는지를 말해 주지 않습니다.`,
        ],
      },
      'perception-audio': {
        paragraphs: [
          `${exp012.shortId}에서는 소리를 들을 수 있는 모델 ${exp012Audio.deployment}를 함께 썼습니다. 과제에 소리 파일이 있으면 이 모델이 업무 지시와 소리를 먼저 받아, 들은 내용을 글로 적습니다. 결과물을 만드는 ${formatModel(exp012.model)}은 그 글을 지시문과 함께 읽습니다. 듣게 하면 나아지는지 비교하려고, 만드는 모델과 실행 방식은 ${exp011.shortId}과 같게 두었습니다.`,
          `소리 파일이 딸린 과제는 ${AUDIO_TASK_COUNT}개입니다. 드럼 녹음에 맞춰 새 반주를 만드는 일, 어긋난 색소폰 녹음을 제자리에 맞춰 다시 섞는 일, 베이스의 틀린 음을 고치는 일, 음악에 맞춰 컴퓨터 그래픽 회사의 홍보 영상을 편집하는 일입니다. 네 과제는 ${exp011.shortId}과 ${exp012.shortId}에서 모두 "성공"이었고, 자체 점검 점수도 차례로 ${AUDIO_TASK_SCORES.map((score) => `${score}점`).join(', ')}으로 똑같았습니다.`,
          `그렇다고 들려줘도 소용없다고 말할 수는 없습니다. 자체 점검은 소리를 듣지 못하니, 결과물의 소리가 나아졌더라도 점수에 드러나기 어렵습니다. 듣는 모델이 정말 답했는지도 모릅니다. 듣는 모델에서 오류가 나도 프로그램은 멈추지 않고 넘어가게 되어 있었는데, 그 모델을 썼는지, 답이 왔는지를 과제별로 적어 두지 않았습니다. 게다가 두 실험 모두 한 번씩만 돌렸습니다.`,
          `그럼 ${exp011.shortId}에서는 왜 점수가 올랐을까요? 그때 도구만 설치한 것이 아니었습니다. 그 전까지 우리 서버의 프로그램은 모델이 만든 소리 파일과 영상 파일을 말없이 버렸고, ${exp011.shortId}을 돌리기 직전에 이것을 고쳤습니다. 모델의 코드가 쓸 수 있는 메모리의 한도도 2GB에서 5GB로 늘렸습니다. 그래서 소리 과제의 점수가 도구 덕분에 올랐는지, 만든 파일이 비로소 남게 돼서 올랐는지, 메모리가 넉넉해져서 올랐는지는 가려낼 수 없습니다.`,
        ],
      },
      'perception-sandbox': {
        paragraphs: [
          `${exp026.shortId}에서는 영상을 보는 단계도 넣었습니다. 우리 프로그램이 영상 하나에서 장면 ${exp026Video.frames_per_video}장, 과제 하나에서 최대 ${exp026Video.max_total_frames}장을 뽑아 모델에게 보여 주면, 모델이 본 내용을 글로 적습니다. 영상 파일이 딸려 이 단계를 쓸 수 있는 과제는 ${VIDEO_TASK_COUNT}개였습니다.`,
          `바뀐 것은 더 있습니다. 결과물을 만드는 모델을 ${formatModel(exp026.model)}로 바꿨고, 과제에 맞는 도구 설명서(Skills)를 과제마다 최대 ${architecture.exp026.max_skills}개까지 붙여 줬습니다. 코드를 돌리는 곳도 우리 서버에서 샌드박스로 옮겼습니다. 이렇게 한꺼번에 바꾸면 결과가 달라져도 무엇 때문인지 가려낼 수 없습니다.`,
        ],
      },
      'perception-results': {
        heading: `성공 ${successSequence}개를 그대로 비교할 수 없는 이유`,
        paragraphs: [
          `정보 산업 과제 ${total}개의 성공률은 ${exp011.shortId}이 ${exp011.information.successRatePct.toFixed(1)}%, ${exp012.shortId}가 ${exp012.information.successRatePct.toFixed(1)}%, ${exp026.shortId}이 ${exp026.information.successRatePct.toFixed(1)}%입니다. 듣고 보게 할수록 나빠진 것처럼 보이지만, 성공하지 못한 것은 모두 15초나 30초짜리 광고 영상을 만드는 과제였습니다. 여기에는 소리 파일도 영상 파일도 딸려 있지 않아서, 듣거나 보는 단계가 쓰일 일이 없었습니다.`,
          `그중 두 번은 영상 편집 도구 MoviePy에서 오류가 났고, 한 번은 자체 점검에서 4점을 받아 떨어졌습니다. 듣고 보는 단계를 넣었다고 영상을 만드는 도구까지 잘 돌아간 것은 아니었습니다.`,
          `"성공"의 기준도 중간에 바뀌었습니다. 3월에는 자체 점검 점수가 기준인 ${PASSING_SCORE}점보다 낮아도 성공으로 남았습니다. 홍보 영상을 편집하는 과제는 영상 대신 계획 문서만 내서 ${AUDIO_TASK_SCORES[3]}점을 받았는데도 ${exp011.shortId}과 ${exp012.shortId}에서 성공이었습니다. 영상이 없는 것은 우리 탓일 수도 있습니다. 도구를 설치해 놓고도, 우리 프로그램이 모든 과제에 붙이는 기본 안내에는 영상을 만들지 말라는 말이 그대로 있었습니다. 5월 17일부터는 이런 과제를 "점검 탈락"으로 적고 다시 돌립니다.`,
          `이 ${total}개에서 과제 하나에 걸린 시간은 차례로 평균 ${benchmark.rows.map((row) => formatSeconds(row.information.avgLatencyMs)).join(', ')}였습니다. 소리와 영상을 분석한 시간은 들어 있지 않으니, ${exp026.shortId}이 듣고 보느라 느려졌다고 할 수는 없습니다. 모델과 실행 방식도 달라서 정확한 이유는 모릅니다.`,
        ],
      },
      'perception-decision': {
        paragraphs: [
          `세 실험에는 빠진 기록이 더 있습니다. ${missingRecords(interpretation.missing_execution_identities)}도 적어 두지 않았습니다. 그래서 언제 무엇을 바꿨는지 변경 기록을 뒤져 봐도, 그중 무엇이 숫자를 바꿨는지는 짚을 수 없습니다.`,
          `7월 14일부터는 과제마다 듣는 모델을 썼는지, 몇 글자짜리 답이 왔는지를 남깁니다. 그날 과제 50개로 돌린 다른 실험 exp027에서는 소리 파일이 딸린 과제 ${AUDIO_TASK_COUNT}개 모두 답이 왔습니다. 하지만 이 실험도 듣는 단계를 켠 채 돌려서, 껐을 때와 비교할 수는 없습니다. 만드는 모델이 그 답을 실제로 참고했는지도 아직 적지 않습니다. 답이 왔다고 해서 제대로 들었다는 뜻도 아닙니다. 12월 22일에 같은 모델에게 이 과제들의 소리 파일을 따로 들려주고 물어봤습니다.`,
          `세 실험에 어떤 도구와 단계를 설정했고 어떤 숫자가 기록됐는지는 확인할 수 있습니다. 하지만 들려준 것이 도움이 됐는지는 아직 말할 수 없습니다. 알아내려면 듣는 단계만 켜고 끄면서 같은 과제를 돌려 비교하고, 그때 듣는 모델이 정말 답했는지도 확인해야 합니다. 결과물의 소리를 직접 들어 보는 채점도 필요합니다. 2026년 12월 22일 현재 그렇게 비교한 결과는 없습니다.`,
        ],
      },
    },
  } as const
}

export const picture = ({ rows, exp026 }: ReadyPerceptionBenchmark) => ({
  title: '모델에게 더해 준 것과, 성공으로 기록된 과제 수',
  changedOnce: `모델과 실행 방식은 ${exp026.shortId}에서만 바뀜`,
  /** Names the three cards on a phone, where each card opens its experiment. */
  stagesLabel: '세 실험의 실험 페이지',
  stages: [
    { title: '도구만 알려 줌', detail: '소리 파일은 이름과 크기만 전달' },
    { title: '소리를 듣는 모델 추가', detail: '소리 파일이 딸린 과제에만 사용' },
    { title: '소리도 듣고 영상도 봄', detail: '모델도 바꾸고 샌드박스에서 실행' },
  ],
  recordedSuccess: '성공으로 기록된 정보 산업 과제',
  selfChecks: rows.map((row) => `자체 점검 ${row.information.avgQaScore.toFixed(2)}점`),
  listeners: rows.map((row) => row.perceptionPaths.length ? '썼는지 기록 없음' : '듣는 모델 없음'),
  phoneNote: `${exp026.shortId}에서는 모델과 실행 방식도 바뀌었습니다. 듣는 모델을 실제로 썼는지는 기록이 없습니다.`,
} as const)

export const dataSource = {
  note: '세 실험의 설정 (perception-note.json)',
  known: '확인된 것과 모르는 것',
  audioStep: '듣는 단계를 넣은 변경',
  sandboxAndVideo: '샌드박스와 영상을 넣은 변경',
  sandboxRequired: '샌드박스를 필수로 바꾼 변경',
  explanation: '성공 수, 자체 점검 점수의 평균, 걸린 시간은 이 사이트를 배포할 때의 실험 보고서에서 읽어 옵니다. 딸린 파일의 종류별 과제 수와 소리 과제 네 개의 점수는 과제 목록과 보고서에서 옮겨 적었습니다. 차트에 나오는 과제별 점수도 같은 보고서에서 읽고, 딸린 파일의 종류와 듣는 모델 시험의 숫자는 과제 목록과 시험 기록에서 읽습니다. 과제가 어떤 종류의 파일을 내야 하는지는 GDPval의 채점표를 보고 적어 두었습니다.',
} as const

export const states = {
  loading: '이 글에 쓸 실험 숫자를 불러오는 중입니다.',
  reportsError: (reason: string) => `실험 보고서를 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reason}`,
  noteError: (reason: string) => `세 실험의 설정 기록을 불러오지 못해 이 글의 본문을 보여 드릴 수 없습니다: ${reason}`,
  missing: (ids: string) => `실험 보고서 모음에 ${ids}이 없어 이 글의 본문을 보여 드릴 수 없습니다.`,
  invalid: (sources: string) => `${sources}의 내용이 이 글을 쓸 때 확인한 것과 달라 본문을 보여 드리지 않습니다.`,
} as const
