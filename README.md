# HelloHarness

TypeScript 를 공부하면서 AI 하네스를 처음부터 직접 만들어 보는 학습 저장소예요.

하네스는 AI 모델을 부르는 프로그램이에요. 질문을 모델에게 보내고, 모델이 고른 도구(파일 읽기·찾기·고치기)를 실행하고, 그 결과를 다시 모델에게 돌려주는 반복을 맡아요. 이 저장소에서는 내 Mac 에서 도는 작은 모델(Ollama `qwen3.5:4b`)에 연결한 터미널 하네스를 단계별로 만들어요.

## 폴더 구조

```
HelloHarness/
├── README.md     ← 루트에는 이 파일만 둬요
├── course/       ← 공부 자료: 과정 설계·단계별 강의·과제·채점·진도
└── harness/      ← 내가 직접 만드는 하네스 코드
```

- 루트에는 `README.md` 외의 파일을 만들지 않아요. 모든 파일은 `course/` 나 `harness/` 아래에 둬요
- 하네스 코드는 전부 직접 써요. 강의·과제 안내·채점은 `course/` 문서에 기록해요

## 과정

과정 설계와 단계 목록은 [course/DESIGN.md](course/DESIGN.md) 에 있어요.
진도는 [course/PROGRESS.md](course/PROGRESS.md) 에서 확인해요.
