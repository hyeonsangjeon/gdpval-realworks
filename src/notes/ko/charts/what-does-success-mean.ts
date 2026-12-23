import type files from '../../../generated/note-charts/what-does-success-mean.json'
import { koreanCharts } from '../../charts/words'

/** The charts of the note on what a success means, in Korean. */
export const charts = koreanCharts<typeof files>()({
  'success-scores-of-220': {
    title: '성공한 과제는 대부분 {from}점에서 {to}점 사이입니다',
    description: '점 하나가 과제 하나이고, 가로는 모델이 자기 결과물에 스스로 매긴 점수({best}점 만점)입니다. 테두리를 두른 두 점은 이 글에서 직접 열어 본 엑셀과 발표 자료입니다.',
    alt: '{month}에 돌린 {run}의 과제 {total}개를 점수대로 쌓은 점 그림입니다. 성공 {won}개 가운데 {middle}개가 {from}점에서 {to}점 사이이고, {high}점 이상은 {highs}개입니다. {pass}점에 못 미쳐 점검에서 탈락한 과제는 {failed}개, 오류는 {stopped}개입니다. 우리가 연 엑셀은 {workbook}점, 발표 자료는 {briefing}점입니다.',
    caption: '성공 {won}개 가운데 {middle}개가 {from}점에서 {to}점 사이이고, {high}점 이상은 {highs}개뿐입니다. 오류로 끝난 {stopped}개는 점수가 없어서 왼쪽에 따로 놓았습니다.',
    labels: {
      run: '{run}, 과제 {total}개', line: '{pass}점부터 "성공"', axis: '모델이 스스로 매긴 점수, 그 아래는 과제 수',
      won: '성공 {won}개', failed: '점검 탈락 {failed}개', stopped: '오류 {stopped}개', workbook: 'S&P {sp} 엑셀', briefing: '발표 자료', score: '점수',
    },
    marks: { value: '{is}', name: '{task}', bin: '{score}점', count: '{count}개', scored: '{score}점, {state}' },
  },
  'success-44-jobs': {
    title: '직업 {jobs}개의 과제 {tasks}개 중 우리가 연 것은 두 개입니다',
    description: '한 줄이 직업 하나, 칸 하나가 과제 하나이고, 숫자는 모델이 스스로 매긴 점수입니다. 동그라미는 "점검 탈락", ×는 오류이고, 테두리를 두른 두 칸이 우리가 파일을 열어 본 과제입니다.',
    alt: '직업 {jobs}개의 과제를 한 줄에 다섯 개씩 산업별로 묶은 그림입니다. 과제 {tasks}개 가운데 성공이 {won}개, 점검 탈락이 {failed}개, 오류가 {stopped}개이고, {whole}개 직업은 다섯 개가 모두 성공입니다. 우리가 연 두 개는 모두 금융·투자 분석가의 과제입니다.',
    caption: '{whole}개 직업은 과제 다섯 개가 모두 "성공"이었습니다. 소프트웨어 개발자는 세 개가 오류로 끝났는데, 세 번 모두 코드가 중간에 끊긴 오류라서 우리 프로그램이 모델의 답에서 코드를 꺼내다 자른 것으로 보입니다. 직업마다 과제가 다섯 개뿐이라, 이것만으로 AI가 어느 직업의 일을 더 잘한다고 말할 수는 없습니다.',
    labels: { scores: '과제 다섯 개의 점수' },
    marks: { value: '{is}', name: '{job}: {all}', scored: '{score}점, {state}', opened: '{score}점, {state} (우리가 연 과제)' },
  },
  'success-two-tasks-in-22-runs': {
    title: '같은 엑셀 과제가 봄에는 낮은 점수로도 "성공"이었습니다',
    description: '{year}년 {from}부터 {until}까지 S&P {sp} 엑셀 과제를 맡기고 자체 점검을 한 실험 {runs}개를 날짜순으로 놓았고, 마지막 하나를 빼면 발표 자료 과제도 함께 맡겼습니다. 높이는 모델이 스스로 매긴 점수이고 색은 그때의 기록이며, 옅게 칠한 곳은 기준인 {pass}점에 못 미치는 점수입니다.',
    alt: '실험 {runs}개에서 두 과제가 받은 점수를 날짜순으로 놓은 그림입니다. {changed} 전의 실험 {before}개에서 S&P {sp} 엑셀은 {won}번 성공으로 기록됐고, 그중 {wonLow}번은 {pass}점 미만이었습니다. 발표 자료는 {briefings}번 모두 성공입니다.',
    caption: '{changed} 전에는 코드가 오류 없이 끝나고 파일이 나오기만 하면, 점수가 낮아도 "성공"으로 적었습니다. S&P {sp} 엑셀은 그때까지의 실험 {before}개에서 {won}번 "성공"이었는데, 그중 {wonLow}번은 모델이 스스로 {pass}점 미만을 준 것이었습니다. 모델이나 지시문, 코드를 돌린 곳이 서로 다른 실험이 섞여 있어서, 점수가 왜 오르내렸는지는 이 그림으로 알 수 없습니다.',
    labels: {
      workbook: 'S&P {sp} 엑셀', briefing: '라틴아메리카 발표 자료', won: '"성공"으로 기록', failed: '"점검 탈락"으로 기록',
      before: '{pass}점 미만도 "성공"이던 때', after: '{changed}부터는 "점검 탈락"',
    },
    marks: { value: '{note}', name: '{run} · {day}', both: '엑셀 {workbook}, 발표 자료 {briefing}', alone: '엑셀 {workbook}, 발표 자료 과제는 없음', scored: '{score}점({state})', point: '{score}점', when: '{day} · {model}' },
  },
  'success-what-the-check-wrote': {
    title: '성공 {won}개 중 {unconfirmed}개에는 확인하지 못했다는 말이 있습니다',
    description: '기둥의 폭은 그 점수를 받은 과제 수이고, 색칠한 높이는 모델이 잘려 보이거나 확인되지 않는 부분이 있다고 적은 비율입니다. 테두리를 두른 칸이 이 발표 자료로, 아무 문제도 적지 않은 {none}개 가운데 하나입니다.',
    alt: '성공한 과제 {won}개를 점수별 기둥으로 나눈 그림입니다. {unconfirmed}개에는 잘려 보이거나 확인되지 않는 부분이 있다는 말이, {other}개에는 다른 문제만 적혀 있고, {none}개에는 아무 문제도 적혀 있지 않습니다. {briefing}점을 받은 발표 자료가 그 {none}개 가운데 하나입니다.',
    caption: '점검할 때 모델은 결과 파일에서 앞부분의 글자 {characters}자까지만 봅니다. PDF는 앞 {pages}쪽까지만 읽고, 파워포인트는 이름과 크기만 알려 줍니다. 그래서 {slides}쪽 발표 자료의 {next}쪽부터는 보지 못한 채 {briefing}점을 줬습니다. {unconfirmed}개는 영어로 적힌 지적에서 "확인할 수 없다"나 "잘려 있다" 같은 말을 찾아 센 것이라, 실제와 조금 다를 수 있습니다.',
    labels: {
      unconfirmed: '확인하지 못한 부분이 있음', other: '다른 문제만 있음', none: '적은 문제 없음',
      unconfirmedKey: '잘려 보이거나 확인되지 않는 부분이 있다고 적음, {unconfirmed}개', otherKey: '다른 문제만 적음, {other}개', noneKey: '아무 문제도 적지 않음, {none}개',
      opened: '이 발표 자료', openedScore: '이 발표 자료, {briefing}점', axis: '모델이 스스로 매긴 점수, 그 아래는 과제 수', score: '점수', share: '확인하지 못한 비율',
    },
    marks: { value: '{count}개 ({share})', name: '{column} · {state}', one: '{score}점', span: '{low}~{high}점' },
  },
  'success-self-score-vs-grade': {
    title: '스스로 매긴 점수가 같아도 채점 점수는 크게 벌어졌습니다',
    description: '과제 {total}개를 모두 돌리고 자체 점검과 채점을 다 거친 {month}의 {run} 결과를, 과제마다 점 하나로 찍었습니다. 줄은 모델이 스스로 매긴 점수({best}점 만점)이고, 가로는 다른 모델이 채점표로 매긴 점수({top}점 만점)입니다.',
    alt: '채점한 과제 {graded}개를 스스로 매긴 점수별로 한 줄씩 놓은 점 그림입니다. 가운데 값은 {last}점 줄의 {lastMiddle}점에서 {first}점 줄의 {firstMiddle}점까지 올라가지만, 스스로 {pass}점 이상을 준 {high}개 가운데 {highBelow}개는 채점에서 {half}점에 못 미쳤습니다.',
    caption: '스스로 높게 매긴 쪽이 채점 점수도 높은 편이지만, {pass}점 이상을 준 {high}개 가운데 {highBelow}개는 {half}점에 못 미쳤고 {pass}점 미만을 준 {low}개 가운데 {lowAbove}개는 {half}점 이상을 받았습니다. 채점 프로그램이 파일을 고르지 못해 {zero}점으로 적은 {unread}개는 왼쪽에 따로 두었고, 오류로 끝나 점수가 없는 {stopped}개는 뺐습니다. 채점한 것도 사람이 아니라 모델({judge})이지만, 다른 모델({otherJudge})에게 채점시켜도 {both}개 가운데 {close}개는 차이가 {near}점 안쪽이었습니다. {run}은 {model}으로 돌린 실험이라, 이 점수가 {july}의 품질을 말해 주지는 않습니다.',
    labels: {
      graded: '채점한 과제 {graded}개', unread: '채점할 파일을 고르지 못한 과제 {unread}개', middle: '가운데 값(크기순으로 놓았을 때 한가운데, 오른쪽 숫자)', axis: '다른 모델이 채점한 점수({top}점 만점)',
      own: '스스로 매긴 점수', tasks: '채점한 과제', none: '채점 못 함', lowest: '가장 낮은 점수', highest: '가장 높은 점수', middleHead: '가운데 값',
    },
    marks: { value: '채점 {value}점', name: '스스로 {own}점 · {task}', row: '{score}점', none: '채점하지 못함' },
  },
  'success-missing-internet': {
    title: '탈락한 {failed}개 중 {failedNoted}개에는 인터넷 자료가 없다는 지적이 있습니다',
    description: '네모 하나가 과제 하나이고, 색칠한 네모는 모델이 점검하면서 인터넷에서 찾아야 할 자료를 구하지 못했거나 임시 자료로 채웠다고 적은 과제입니다. 왼쪽 묶음이 점검에서 탈락한 과제이고, 테두리를 두른 것이 S&P {sp} 엑셀입니다.',
    alt: '점수별로 과제를 네모로 쌓은 그림입니다. 인터넷 자료가 없다는 지적은 점검에서 탈락한 {failed}개 가운데 {failedNoted}개, 성공한 {won}개 가운데 {wonNoted}개에 있습니다.',
    caption: '같은 지적을 받고도 {pass}점 이상이어서 "성공"으로 기록된 과제가 {wonNoted}개 더 있습니다. 지적은 모델이 쓴 것이라 늘 맞지는 않습니다(이 지적을 받고 탈락한 {failedNoted}개 가운데 집 소개 자료를 만드는 과제에는 필요한 집 목록이 엑셀로 딸려 있었습니다). 샌드박스를 쓰지 않은 실험에도 같은 지적이 있습니다. 그때는 인터넷을 막지 않았지만, 우리 프로그램이 모든 과제에 붙이는 기본 안내가 인터넷에 접속하지 말라고 했습니다. 오류로 끝난 {stopped}개는 점검을 받지 않아 뺐습니다.',
    labels: { noted: '인터넷 자료가 없다는 지적', rest: '그런 지적 없음', failed: '탈락', won: '성공', score: '점수' },
    marks: { value: '{state}', name: '스스로 {grid} · {task}', below: '{score}점 미만', one: '{score}점', span: '{low}~{high}점', part: '{tasks}개 중 {noted}개' },
  },
})
