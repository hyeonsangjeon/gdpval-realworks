import type files from '../../../generated/note-charts/list.json'
import { koreanCharts } from '../../charts/words'

export const charts = koreanCharts<typeof files>()({
  'list-runs-in-time-order': {
    title: '{tasks}개 과제를 모두 시킨 실험 {runs}개',
    description: '{year}년 {from}부터 {until}까지 돌린 실험으로, 한 줄이 실험 하나이고 막대 전체가 과제 {tasks}개입니다. 막대는 모델이 자기 결과물에 매긴 점수({best}점 만점)와 오류로 나눴고, 막대 위의 가는 선은 그때 우리가 "성공"으로 적은 과제까지 이어집니다.',
    alt: '실험 {runs}개를 시기와 모델별로 묶어, 먼저 시작한 묶음부터 놓은 막대그림입니다. {changed} 전에는 스스로 {pass}점 미만을 준 과제도 성공에 들어 있었고, 그날부터는 빠졌습니다. {model}을 같은 조건으로 네 번 돌린 실험의 성공은 {least}개에서 {most}개까지입니다. {september}에는 과제 {septemberErrors}개가 오류로 멈췄습니다.',
    caption: '점수는 모델이 스스로 매긴 것이고, 다른 사람이나 다른 모델이 채점한 값이 아닙니다. 점선 위와 아래는 "성공"의 뜻이 다르고 모델과 실행 방법도 함께 달라서, 성공 수를 서로 비교할 수 없습니다. {model}을 같은 조건으로 네 번 돌렸을 때도 {least}개에서 {most}개까지 달랐습니다. Azure 환경에서 돌린 {azure}은 도중에 오류가 나도 성공으로 셌습니다. {september}의 오류 {septemberErrors}개 가운데 {septemberLost}개는 요청이 한도에 걸려 거절되거나 연결이 끊겨서, 모델의 답을 끝까지 받지 못한 것입니다.',
    labels: {
      high: '스스로 {pass}점 이상', unscored: '끝냄, 점수 없음', stopped: '오류로 멈춤', line: '그때 "성공"으로 적은 과제', success: '성공',
      changing: '조건을 바꿔 아홉\u00a0번', four: '같은 조건으로 네\u00a0번', two: '같은 조건으로 두\u00a0번', may: '{march}과 같은 설정', july: '직접 만든 작업 공간에서',
      september: '모델이 직접 코드를 돌리고 고침', november: '같은 방식, 실패한 {firstFailed}개 중 {ranAgain}개는 다시\u00a0돌림',
      changed: '{changed}:', changedNote: '스스로 {pass}점 미만을 준 과제는 성공에서 빼고 다시 시킴',
      later: '{september}, {november}:', laterNote: '모델에게 스스로 점수를 매기게 하지 않음',
      azureRule: '도중에 오류가 나도 성공', lost: '오류 {septemberLost}개는 답을 끝까지 받지 못함', firstTry: '처음에는 {firstTry}개 성공',
    },
    marks: { value: '{row}: 성공 {end}개', name: '{day} · {model}{parts}{more}', part: ' · {state} {count}개', span: '{from}~{to}', spanInMonth: '{from}~{to}일', setup: '{model}\u00a0· {what}', more: ' · {note}' },
  },
  'list-jobs-stuck': {
    title: '직업 {jobs}개의 과제, 얼마나 자주 막혔나',
    description: '한 줄이 직업 하나, 네모 하나가 과제 하나이고, 색이 뚜렷할수록 {from}부터 {to}까지 돌린 실험 {spring}개에서 자주 막힌 과제입니다. 막혔다는 것은 오류로 멈췄거나, 모델이 자기 결과물에 {best}점 만점에 {pass}점 미만을 줬다는 뜻입니다.',
    alt: '직업 {jobs}개의 과제를 {each}개씩 네모로 놓고 실험 {spring}개에서 막힌 횟수를 나타낸 그림입니다. 과제 {never}개는 한 번도 막히지 않았고 {always}개는 {spring}번 모두 막혔습니다. 열 번 이상 막힌 과제가 있는 직업은 {often}개입니다.',
    caption: '열 번 이상 막힌 과제가 있는 직업은 {often}개인데, 그중 {both}개에는 많아야 한 번 막힌 과제도 있습니다. 모델 탓이 아닌 것도 섞여 있습니다. 공공 행정의 첫 네모는 행정 서비스 관리자가 학술 논문 다섯 편을 찾아 표로 정리하는 과제인데, {paper}번 모두 막혔고 우리 프로그램이 모든 과제에 붙이는 기본 안내는 그때마다 인터넷에 접속하지 말라고 했습니다. 소프트웨어 개발자의 과제가 막힌 {coders}번 가운데 {cut}번은 우리 프로그램이 모델의 답에서 코드를 꺼내다 중간에 자른 것으로 보입니다. 직업마다 과제가 {each}개뿐이고 점수도 모델이 스스로 매긴 것이라, AI가 그 직업의 일을 얼마나 잘하는지를 뜻하지는 않습니다.',
    labels: { times: '실험 {spring}개 가운데 막힌 횟수', five: '과제 {each}개가 막힌 횟수' },
    marks: { value: '{runs}번 가운데 {text}번 막힘', name: '{task} · 오류 {errors}번, 스스로 {pass}점 미만\u00a0{low}번' },
  },
  'list-same-tasks-stuck': {
    title: '같은 과제가 되풀이해서 막혔습니다',
    description: '줄 하나가 실험 하나, 세로 한 자리가 과제 하나이고, 색이 있는 칸은 오류로 멈췄거나 모델이 스스로 {pass}점 미만을 준 과제입니다. {springEnd}까지 돌린 실험 {spring}개(아래에서는 "봄")에서 자주 막힌 과제일수록 왼쪽에 놓았습니다.',
    alt: '실험 {runs}개를 줄로, 과제 {tasks}개를 칸으로 놓은 그림입니다. 봄에 {ten}번 이상 막힌 과제가 {often}개, 한 번도 안 막힌 과제가 {never}개입니다. {may}에 막힌 {mayStuck}개 가운데 {mayOften}개, {july}에 막힌 {julyStuck}개 가운데 {julyOften}개가 자주 막힌 {often}개에 듭니다.',
    caption: '봄의 결과로 순서를 정했으니 위의 {spring}줄이 왼쪽에 몰린 것은 당연하고, 볼 것은 그 아래 네 줄입니다. {may}에 막힌 {mayStuck}개 가운데 {mayOften}개, {july}에 막힌 {julyStuck}개 가운데 {julyOften}개가 왼쪽의 {often}개에 들어 있습니다. 봄에 한 번도 막히지 않은 {never}개는 {may}과 {july}에도 막히지 않았습니다. {september}의 오류 {septemberErrors}개는 이 {never}개 가운데 {septemberNever}개를 포함해 자리를 가리지 않고 났고, 그중 {septemberLost}개는 요청이 거절되거나 연결이 끊긴 것입니다. {september}과 {november}에는 모델에게 점수를 매기게 하지 않아서 오류만 보입니다.',
    labels: {
      often: '봄에 열 번 이상 막힘', some: '봄에 한 번에서 아홉 번 막힘', never: '봄에 한 번도 안 막힘', oftenShort: '봄에 {ten}번 이상 막힘', someShort: '봄에 {one}~{nine}번 막힘', neverShort: '봄에 안 막힘',
      stopped: '오류로 멈춤', fine: '막히지 않음', finished: '끝냄, 점수 없음', errors: '그중 오류', unscored: '점수를 매기지 않은 실험',
    },
    marks: { value: '{state}', name: '{column} · {row} · 봄에 {value}번 막힘', span: '{from}~{to}', spanInMonth: '{from}~{to}일', tasks: '과제 {count}개', head: '{name} (과제\u00a0{count}개)' },
  },
  'list-why-stopped': {
    title: '오류 {errors}번 가운데 {ours}번은 우리 쪽 탓으로 보입니다',
    description: '네모 하나가 끝내 오류로 멈춘 과제 하나이고, 실험 {runs}개의 오류를 이유별로 모았습니다. 색을 넣은 줄은 모델이 엑셀의 열 이름처럼 파일 안에 있는 것을 잘못 짐작한 {guesses}번과, 우리 프로그램이나 서버, 지시문이 원인으로 보이는 {ours}번입니다.',
    alt: '오류 {errors}번을 이유별로 모은 그림입니다. 모델이 파일 안에 있는 것을 잘못 짐작한 것이 {guesses}번으로 가장 많고, 우리 쪽 탓으로 보이는 것이 {ours}번, 나누지 못한 것이 {unsorted}번입니다.',
    caption: '코드가 중간에서 잘린 {cut}번은 우리 프로그램이 모델의 답에서 코드를 꺼내다 자른 것으로 보입니다. 자신감 숫자는 모델에게 얼마나 자신 있는지 답 끝에 적게 한 숫자이고, LibreOffice는 문서를 만들고 바꾸는 프로그램, MoviePy는 영상을 편집하는 도구입니다. 이 숫자와 MoviePy 때문에 난 오류는 모델이 쓴 코드에서 났지만, 지시문을 쓰고 서버에 도구를 설치한 것은 우리라서 우리 쪽에 넣었습니다. 오류의 이유는 기록에 남은 오류 글을 보고 우리가 나눴고, {unsorted}번은 나누지 못했습니다. 모델이나 지시문이 서로 다른 실험이 섞여 있고, 모델이 스스로 낮은 점수를 준 과제의 이유는 이 그림에 없습니다.',
    labels: { guessed: '엑셀의 열 이름처럼 파일 안에 있는 것', ours: '우리 쪽 탓으로 보임', rest: '그 밖의 오류', unsorted: '이유를 나누지 못함', guess: '모델의 잘못된 짐작', cause: '이유', group: '구분', errors: '오류', different: '서로 다른 과제' },
    marks: { value: '{why}', name: '{task} · {run}, {day} · {again}', again: '이 이유로 {times}번 멈춘 과제', unsortedAgain: '이유를 나누지 못한 오류가 {times}번 난 과제' },
  },
})
