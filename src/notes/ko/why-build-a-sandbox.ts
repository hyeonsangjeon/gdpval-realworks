/** The three places the note tells about. Both of its pictures read them from here. */
export const picture = {
  title: '모델이 쓴 코드를 돌린 세 장소',
  good: '좋은 점',
  bad: '아쉬운 점',
  places: [
    {
      name: '우리 서버에서 바로',
      when: '2월부터',
      good: ['무엇을 깔지 우리가 정함', '멈추면 오류 기록이 남음'],
      bad: ['모델이 그 자리에서 못 고침', '없는 도구를 찾으면 멈춤'],
    },
    {
      name: 'Azure가 관리하는 환경',
      when: '3월에 비교',
      good: ['모델이 코드를 돌려 봄', '틀리면 고쳐 다시 돌림'],
      bad: ['안을 들여다볼 수 없음', '다른 회사 모델은 못 돌림'],
    },
    {
      name: '직접 만든 작업 공간',
      when: '7월부터 · 샌드박스',
      good: ['도구를 미리 넣어 둠', '결과 파일을 검사해 고침'],
      bad: ['인터넷을 쓸 수 없음', '시간이 더 걸림'],
    },
  ],
} as const
