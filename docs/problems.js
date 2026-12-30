export const topics = [
  { kind: 1, level: "초등", title: "덧셈과 뺄셈" },
  { kind: 2, level: "초등", title: "똑같이 나누기" },
  { kind: 3, level: "초등", title: "전체의 일부 구하기" },
  { kind: 4, level: "초등", title: "사다리꼴의 넓이" },
  { kind: 5, level: "중등", title: "정수의 혼합 계산" },
  { kind: 6, level: "중등", title: "일차방정식" },
  { kind: 7, level: "중등", title: "일차함수의 기울기" },
  { kind: 8, level: "중등", title: "피타고라스 정리" },
  { kind: 9, level: "고등", title: "나머지정리" },
  { kind: 10, level: "고등", title: "등차수열의 합" },
  { kind: 11, level: "고등", title: "조합과 경우의 수" },
  { kind: 12, level: "고등", title: "미분계수" },
];

export function problem(kind, n) {
  if (!Number.isInteger(n) || n < 0 || n > 100000) {
    throw new RangeError("문제 번호는 0부터 100000까지의 정수여야 합니다.");
  }

  // 373 is coprime to 1000, so every 1000 consecutive indices use all digit triples.
  const v = (373 * n) % 1000;
  const a = Math.floor(v / 100);
  const b = Math.floor(v / 10) % 10;
  const c = v % 10;

  switch (kind) {
    case 1:
      return `도서관에 책이 ${125 + 10 * a}권 있었어요. ${23 + b}권을 새로 들이고 ${15 + c}권을 빌려주었어요. 지금 도서관에 남은 책은 몇 권인가요?`;
    case 2:
      return `연필 ${12 + a}자루씩 들어 있는 상자가 ${2 + b}개 있어요. 연필을 ${2 + c}명에게 똑같이 최대한 많이 나누면 한 명이 몇 자루씩 받나요? (남는 연필은 따로 둡니다.)`;
    case 3:
      return `색종이 ${(b + 11) * (c + 3)}장 중 ${a + 1}/${b + 11}을 사용했어요. 사용한 색종이는 몇 장인가요? 먼저 전체를 분모만큼 똑같이 나누어 보세요.`;
    case 4:
      return `윗변이 ${a + 3} cm, 아랫변이 ${b + 13} cm, 높이가 ${2 * (c + 2)} cm인 사다리꼴의 넓이는 몇 cm²인가요? 두 밑변의 길이의 합에 높이를 곱하고 2로 나누세요.`;
    case 5:
      return `다음 식의 값을 구하세요. (−${a + 2}) × (${b + 1} − ${c + 11}) − 15. 괄호 안을 먼저 계산하세요.`;
    case 6:
      return `일차방정식 ${a + 2}x + ${b + 3} = ${(a + 2) * (c + 2) + b + 3}의 해를 구하세요. 양변에서 같은 수를 빼 보세요.`;
    case 7:
      return `두 점 (${a + 1}, ${b + 1}), (${a + 4}, ${b + 1 + 3 * (c + 1)})을 지나는 직선의 기울기를 구하세요. y의 변화량을 x의 변화량으로 나누세요.`;
    case 8:
      return `직각을 이루는 두 변의 길이가 ${a + 3} cm와 ${b + 13} cm인 직각삼각형이 있습니다. 빗변을 한 변으로 하는 정사각형에서 넓이가 ${c + 1} cm²인 부분을 잘라 내면 남은 넓이는 몇 cm²인가요?`;
    case 9:
      return `다항식 P(x) = x³ + ${a + 2}x² − ${b + 1}을 x − ${c + 1}로 나눈 나머지를 구하세요. 나누는 식의 값이 0이 되는 수를 P(x)에 대입하세요.`;
    case 10:
      return `첫째항이 ${a + 1}이고 공차가 ${b + 1}인 등차수열의 첫째항부터 제${c + 5}항까지의 합을 구하세요. 첫째항과 마지막 항의 평균을 이용하세요.`;
    case 11:
      return `서로 다른 소설 ${a + 3}권, 시집 ${b + 2}권, 수필집 ${c + 2}권 중 소설 2권, 시집 1권, 수필집 1권을 고르는 경우의 수를 구하세요. 고르는 순서는 구별하지 않습니다.`;
    case 12:
      return `함수 f(x) = ${a + 2}x³ − ${b + 2}x² + 5x의 x = ${c + 1}에서의 미분계수를 구하세요. 각 항을 미분한 뒤 주어진 값을 대입하세요.`;
    default:
      throw new RangeError("알 수 없는 문제 유형입니다.");
  }
}
