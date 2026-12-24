import type files from '../../../generated/note-charts/is-your-own-gpu-cheaper.json'
import { koreanCharts } from '../../charts/words'

/** What the charts of the note about running a small model on a rented GPU say. */
export const charts = koreanCharts<typeof files>()({
  'serving-price-and-answers': {
    title: '우리 모델이 가장 쌀 때도 API {better}개가 더 많이 맞혔습니다',
    description: '모든 모델에 같은 {questions}문항을 풀게 했습니다. 위로 갈수록 많이 맞힌 것이고, 아래 눈금을 하나 넘을 때마다 값이 두 배가 됩니다.',
    alt: '{questions}문항 가운데 우리 모델은 {ours}개를 맞혔고, {thousand}문항의 값은 넘기는 방법에 따라 {low}센트에서 {high}센트까지입니다. API {apis}개 가운데 {better}개가 더 많이 맞혔고, 가장 많이 맞힌 것은 {best}개입니다.',
    caption: '점 하나가 API 모델 하나이고, 가로로 늘어선 점 {ways}개는 우리 모델 하나를 서로 다른 방법으로 돌린 것입니다. 우리 모델이 맞힌 수는 한꺼번에 푼 한 번으로 셌고, 나머지 {others}개는 {before}년 문항 {asked}개씩으로 시간만 쟀지만 같은 모델이라 같은 높이에 놓았습니다. GPU는 쉬지 않고 쓴다고 보았고, API는 {year}년 {day}의 공개 정가입니다. API가 내용 검사(해로운 내용을 걸러 내는 장치)로 막은 문항은 모델마다 {refusedLow}~{refusedHigh}개이고, 틀린 것으로 셌습니다. 모델마다 크기가 다르고 공개된 기출 문제를 미리 본 모델이 있을 수도 있으니, 제품의 순위로 읽으면 안 됩니다.',
    labels: { x: '{thousand}문항의 값(센트)', y: '맞힌 문항({floor}부터)', apis: 'API 모델', ours: '우리 모델, 빌린 GPU', untuned: '우리 모델, 추가 학습 전', all: '한꺼번에', single: '하나씩', model: '모델', right: '맞힌 문항({questions}개 중)', price: '{thousand}문항의 값', lost: '우리 모델만 맞힘', won: 'API만 맞힘', stopped: '내용 검사에 막힘', cut: '한도를 다 써서 답이 없음',
      way0: '하나씩, 매번 처음부터 읽음', way1: '{at}개씩, 매번 처음부터 읽음', way2: '{more}개씩, 매번 처음부터 읽음', way3: '{most}개씩, 매번 처음부터 읽음', way4: '하나씩, 앞부분은 한 번만', way5: '{at}개씩, 앞부분은 한 번만', way6: '{more}개씩, 앞부분은 한 번만', way7: '{most}개씩, 앞부분은 한 번만', way8: '서버 없이 한꺼번에' },
    marks: { value: '{y}개 맞힘, {price}', name: '{task}', ours: '우리 모델 · {way}', cents: '{cents}센트', dollars: '{dollars}달러' },
  },
  'serving-one-cent': {
    title: '{cent}센트로 푼 문항이 {few}개에서 {many}개까지 달랐습니다',
    description: '{cent}센트면 이 GPU를 {seconds}초 빌리고, 네모 하나는 그 시간에 답할 수 있는 문항 하나입니다(잰 속도로 계산한 수). 네 줄은 모델과 GPU는 그대로 두고 문항을 넘기는 방법을 바꾼 것입니다.',
    alt: '{cent}센트로 답한 문항은 한 번에 하나씩 넘기면 {few}개, 같은 앞부분을 한 번만 읽게 하면 {reuse}개, 거기에 한 번에 {at}개씩 넘기면 {eight}개, 서버 없이 {all}개를 한꺼번에 넘기면 {many}개입니다.',
    caption: '공개 정가인 시간당 {hour}달러로, GPU가 쉬지 않고 일한다고 보고 계산했습니다. 모델을 올리는 시간은 뺐습니다. 위의 세 줄은 {before}년 문항 {asked}개로 한 번씩만 쟀습니다. 마지막 줄은 {from}~{to}년 문항 {all}개이고, 같은 크기의 모델로 {timed}번 재도 {fast}~{slow}초로 거의 같았습니다.',
    labels: { how: '문항을 넘긴 방법', answered: '{cent}센트로 답한 문항', one: '한 번에 하나씩', reuse: '+ 같은 앞부분은 한 번만 읽기', eight: '+ 한 번에 {at}개씩', batch: '서버 없이 {all}개를 한꺼번에' },
    marks: { value: '{count}문항', name: '{grid}', end: '{count}개' },
  },
  'serving-same-questions-again': {
    title: '같은 문항을 다시 보내면 느린 모델도 빨라 보입니다',
    description: '문항을 하나씩 보냈을 때 첫 글자가 나올 때까지 걸린 시간의 가운데 값(밀리초)으로, 절반은 이보다 더 걸리고 절반은 덜 걸렸습니다. 왼쪽부터 저장해 둔 것이 없을 때, 모든 문항에 공통인 앞부분만 저장했을 때, 이미 보낸 문항이라 전체가 저장돼 있을 때입니다.',
    alt: '첫 글자가 나올 때까지 압축한 모델은 저장해 둔 것이 없으면 {nothing}밀리초, 공통 앞부분이 저장돼 있으면 {shared}밀리초, 문항 전체가 저장돼 있으면 {all}밀리초가 걸렸습니다. 원래 크기의 모델은 차례로 {nothingBig}, {sharedBig}, {allBig}밀리초입니다.',
    caption: '{wrong}의 첫 측정은 단계마다 같은 문항 {asked}개를 다시 보냈으니, 두 번째 단계부터는 맨 오른쪽 상태를 잰 셈입니다. {right}에 새 문항으로 다시 재자, 공통 앞부분이 저장돼 있어도 압축한 모델은 첫 글자까지 원래 크기 모델의 {times}배가 걸렸습니다. 첫 측정의 기록은 공개 저장소에 없어서, 맨 오른쪽 값은 같은 날 긴 답을 시킨 측정에서 가져왔습니다.',
    labels: { stored: '저장해 둔 것', nothing: '없음', shared: '공통 앞부분만', all: '문항 전체 (다시 보낸 문항)', original: '원래 크기의 모델', compressed: '압축한 모델', y: '첫 글자까지(밀리초)' },
    marks: { each: '{line}\u00a0{label}밀리초' },
  },
  'serving-in-time': {
    title: '{at}개보다 많이 보내면 더 싸지지 않고 늦는 답만 늘었습니다',
    description: '네모 하나가 서버에 보낸 문항 하나입니다. 줄마다 {asked}개를 보냈고, 한 번에 몇 개씩 보내는지만 {first}, {at}, {more}, {most}개로 바꿨습니다.',
    alt: '제때 온 답은 하나씩 보낼 때와 {at}개씩 보낼 때 {asked}개 모두, {more}개씩은 {inTimeMore}개이고 {most}개씩은 없습니다. {thousand}문항의 값은 하나씩 {one}센트, {at}개씩 {cheap}센트, {more}개씩 {mid}센트, {most}개씩 {dear}센트입니다.',
    caption: '제때란 첫 글자가 {first}초 안에 나오고 {whole}초 안에 다 왔다는 뜻이고, 재기 전에 정해 둔 기준입니다. 줄마다 한 번만 쟀으니, {at}개씩이 {more}개씩보다 정말 싼지는 알 수 없습니다. 보낸 프로그램이 서버와 같은 컴퓨터에서 돌아서 인터넷을 오가는 시간은 들어 있지 않습니다. 어느 문항이 늦었는지는 기록에 없고 수만 남아 있어서, 제때 온 것부터 늘어놓았습니다.',
    labels: { met: '제때 온 답', late: '늦은 답', at: '한 번에 보낸 문항', reuse: '앞부분 읽기', price: '{thousand}문항의 값(센트)', middle: '가운데 값(초)', slowest: '{hundred}개 중 {ninetynine}개가 온 시간(초)', on: '한 번만', off: '매번' },
    marks: { at: '{count}개씩', end: '{per}문항에 {cents}센트', name: '{grid} 보냈을 때' },
  },
  'serving-line-at-the-door': {
    title: '읽을 것이 거의 없어도 한 번에 {most}개면 줄이 생겼습니다',
    description: '문항 전체가 저장돼 있어서 모델이 새로 읽을 것이 거의 없던 측정입니다. 뒤쪽에 선 문항이 첫 글자를 받기까지 몇 초 걸렸는지를(문항 {of}개 중 {ninetynine}개가 그 안에 받은 시간), 한 번에 보낸 수에 따라 그렸습니다.',
    alt: '한 번에 {most}개를 보냈을 때 문항 {of}개 중 {ninetynine}개가 원래 크기의 모델에서는 {big}초, 압축한 모델에서는 {small}초 안에 첫 글자를 받았습니다.',
    caption: '모델이 느려서 생긴 줄이라면 압축한 모델 쪽이 더 길어야 하는데, 두 선은 거의 같습니다. 거의 맨 뒤에 선 문항의 시간이라 가운데 값은 이보다 짧고, {most}개씩일 때 원래 크기의 모델이 {middle}초, 압축한 모델이 {middleSmall}초였습니다. {day}에 긴 답을 시킨 측정이고, 조건마다 문항 {asked}개를 한 번씩 보냈습니다.',
    labels: { x: '한 번에 보낸 문항', y: '첫 글자까지(초)', original: '원래 크기의 모델', compressed: '압축한 모델', middle: '원래 크기의 모델, 가운데 값', middleSmall: '압축한 모델, 가운데 값' },
    marks: { stop: '{x}개씩', each: '{line}\u00a0{y}초' },
  },
  'serving-only-the-seed': {
    title: '시드만 바꿔도 {questions}문항 중 {seedAll}개의 결과가 바뀌었습니다',
    description: '지금 모델과 비교해 맞고 틀림이 바뀐 문항만 그렸고, 점 하나가 문항 하나입니다. 맨 위는 시드만 바꾼 것이고, 아래 여섯 줄은 학습 방법을 바꾼 것입니다.',
    alt: '시드만 바꾸자 맞히던 {seedLost}문항을 틀리고 틀리던 {seedWon}문항을 맞혔습니다. 학습 방법 {recipes}가지에서는 {least}~{most}문항의 결과가 바뀌었고, 기준인 {bar}문항 이상 늘어난 것은 없습니다.',
    caption: '여기 그린 것은 학습을 마쳤을 때의 결과입니다. 우리가 정한 규칙은 학습 도중의 가장 나은 시점(비슷하면 이른 쪽)을 골라, {bar}문항({points}%포인트) 이상 늘었는지 보는 것이었습니다. 그렇게 골라도 시드만 바꾼 것은 {seedPicked}문항 늘었고, {recipes}가지는 {pickedLow}문항 줄어든 것부터 {pickedHigh}문항 늘어난 것까지였습니다. 기준에 닿은 것이 없어서 {later}~{last}년 문항으로는 다시 재지 않았습니다. 지금 모델은 앞의 차트에 나온 모델과 같은 방법으로, 다른 프로그램을 써서 학습한 것입니다.',
    labels: { changed: '바꾼 것', lost: '새로 틀림', lostNote: '맞음 → 틀림', won: '새로 맞힘', wonNote: '틀림 → 맞음', net: '합치면', s0: '시드만', s1: '두 바퀴 대신 네 바퀴', s2: '네 바퀴, 보기 순서 섞기', s3: '섞기, 조금씩 고치며 배우기', s4: '섞기, 크게 고치며 배우기', s5: '섞기, 문항이 적은 시험을 더 자주', s8: '모델이 쓴 풀이로도 학습' },
    marks: { net: '합치면 {net}문항' },
  },
  'serving-idle-hours': {
    title: '{each}초에 {each}문항쯤 들어와도 API {apis}개 중 {cheaper}개가 더 쌉니다',
    description: '잰 값이 아니라 계산입니다. 하루 문항 수를 바꾸면 종일 켜 둔 GPU의 값(점선)이 움직이고, 점선 왼쪽의 API가 GPU보다 쌉니다.',
    alt: '{each}초에 {each}문항쯤 들어오면 API {apis}개 가운데 {cheaper}개가 종일 켜 둔 GPU보다 쌉니다.',
    caption: 'GPU를 종일 켜 두면 하루 {day}달러(시간당 {hour}달러)이고, 저장 공간과 관리하는 사람의 품은 빼고 이 값만 그날의 문항 수로 나눴습니다. 문항이 하루 내내 고르게 들어온다고 보았고, 일하는 시간은 서버에서 잰 가장 빠른 속도(초당 {perSecond}문항)로 계산했습니다. 눈금은 그 속도로 한 장이 하루에 받을 수 있는 최대에서 끝나는데, 문항 {asked}개를 보낸 {seconds}초 동안 잰 속도라 하루 내내 이대로일지는 알 수 없습니다.',
    labels: { volume: '하루에 들어오는 문항 수', back: '처음 자리로', gpu: '우리 모델, 종일 켜 둔 GPU', cheaper: 'GPU보다 싼 API', dearer: 'GPU보다 비싼 API', axis: '{thousand}문항의 값(세로줄마다 열 배). 오른쪽은 {questions}문항 중 맞힌 수', model: '모델', right: '맞힌 문항({questions}개 중)', price: '{thousand}문항의 값', even: '값이 같아지는 하루 문항 수' },
    marks: { few: '{count}문항', many: '{count}만 문항', beyond: '{count} (한 장으로는 못 받음)', says: '하루 {questions}이면 GPU가 일하는 시간은 {busy}이고, {per}문항에 {price}가 듭니다.', always: '종일', hours: '{hours}시간 {minutes}분', minutes: '{minutes}분', under: '{minutes}분 미만', cents: '{cents}센트', dollars: '{dollars}달러', alt: '하루 {questions}이면 종일 켜 둔 GPU로 {per}문항을 푸는 데 {price}가 들고, 그보다 싼 API는 {cheaper}개입니다.' },
  },
})
