import React from "react";
import {
  LayoutGrid,
  List,
  Lock,
  BadgeCheck,
  ArrowRight,
  Users,
  Info,
  Rocket,
  Send,
  Clock,
  Sparkles,
  Star,
  TrendingUp,
  TrendingDown,
  History,
} from "lucide-react";
import { Button } from "@repo/ui/components/ui/button";
import AuctionFiltersSidebar from "../../league/[leagueId]/market/_components/auction-filters-sidebar";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/ui/select";

const federationsData = [
  {
    id: "1",
    name: "Master Liga Brasil (MLB)",
    description:
      "A maior comunidade de Master Liga online de PES 6. Mercado de transferências ativo, painel financeiro próprio e 4 divisões com acesso e descenso.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2018",
    participants: { current: 60, max: 64 },
    status: "open",
    verified: true,
  },
  {
    id: "2",
    name: "Copa Elitária X1",
    description:
      "Foco total no competitivo X1 com times originais (sem patch de atributos). Exigimos conexão cabeada e gravação das partidas contra cheaters.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuCm75xH65Jgq8C4sT3lyWTsDElpQkblndbplFBlhr8gLUHspAIwX4R_cUkNF5CrWo55dNeuQwmh8ccTJByW6MO3POmRlA3DuRtcV-ggRqZVZuKhxIrv2lycSL2yde8-GtwMjz_iClRsXHC_m69_j-jaoYGVMlNQWBbxGdwxa_UME9l3YxwBUzfc5cwDU742FFVSBKL8L4AGEK1_AMVnpzpP6nZYttqLG4tkJUotmOMFKC30DoS9lJDZGzHZJR3biW6WyAodetcK1sU",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2021",
    participants: { current: 30, max: 32 },
    status: "request",
    verified: true,
  },
  {
    id: "3",
    name: "Superliga Bomba Patch",
    description:
      "100% atualizado! Campeonato casual focado nos times do Brasileirão. Foco na resenha no Discord, nostalgia e elencos atualizados da temporada atual.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuBIWGuR91x6Q-y9z1uz2TprQucVbSXiTNC0sHhNkVMpm-7p1BI9t22BkTR0qzUcRdXbQUWlPA5w8DQhwRvTdSMTiP1N6UF1Ckx1HV6Tx_GrOAtIVIuTbxxpgkl97M2SlE2kcE9DRVGsP4MfWjhMx57bkSkf7IBjzcKjlUcvorvNnrHfLkoJrzqfoqhQZXWxRARw4rrKEgVJk_txj_p8kw1dq7R4mQfcyxUJWZPnehsnsIprkjXvvaWmKnyXnf1zamlRHQX_-cYiSAQ",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2023",
    participants: { current: 16, max: 20 },
    status: "open",
    verified: false,
  },
  {
    id: "4",
    name: "PES 6 World Cup Classics",
    description:
      "Torneio exclusivo usando o Shollym Patch Clássico. Jogue com seleções históricas (Brasil 2002, França 98, etc). Necessário teste de ping antes da aprovação.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuD7ek3PhR4NSIXNwlJMgglSN8AxdCF38opYd9MfpY6Bk8ElK06N00CI1aIiiaGSmPafTTRXiNFNildqdifYjWMzNpvuvj7ukdH7E_POMJiI20z3QaS5YlBZYvdZeXbL3LsCCQk-sg8ji_lt5KUUaAzQINmtU0YpZfgOqkqQLdTlUpTzvdBOk9nr6id4P3PEpU48tE_6YRK-RZbJ_u_FFg1aO5DLe3XkvHeSErgnOQjwIuFw18RoTu0nGF9DmhdFTeQb8MrdMdwfVKv1",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2020",
    participants: { current: 28, max: 32 },
    status: "request",
    verified: true,
  },
  {
    id: "5",
    name: "Liga Firebird Europeia",
    description:
      "Campeonato focado apenas em clubes europeus rodando no Firebird Patch. Formato de pontos corridos com Champions League no final da temporada.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuB0uljRHQjgXxQy2ABkLpWOpEZVp5MCmcSgPBD4_fvUn_jrhEdlEIowMJzZB8Z2VMNYuHGxP3BG2tffBcFyK32zOfvZjJwJ_gZlZveC8hqsDieELcSr1N5iL7bvbfgsPUvujCwZpHzgP3jZhsTZ3WkzArh6xujlmb8DVUYIr5RytjqyUg87JEufQilPShbgb_T96QD454PDNrkRsGTRbENEvMOesXx9d4Nfa6gmdlSIAK3b2RYO0KJ9OE7daxMvQ4iOzgJgZ5J5Vq_S",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2022",
    participants: { current: 18, max: 24 },
    status: "open",
    verified: false,
  },
  {
    id: "6",
    name: "Federação Sul-Americana (FSAP)",
    description:
      "Apenas para os fortes. Foco na Libertadores e Sul-Americana. Avaliamos o histórico do jogador (quitters não são aceitos).",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuD99TynCXjyH-XMIY_PbjvKI3ldCT4P_pM34Kd6XvWYQkvwzCqiY9-Pm0rSxbjv2DFskh4oGEs7HPEkGSes3gIMzxj0FH7z5ntm85MCnp22sahybk7AwUblB01gKOJIpQSUr2XLPplImbP3qPZucKUhrurqgyepvYKC0onbN9EboCkvjqhL0omzUSMGt3H6I2NyUcWA0--XsZ91jzy-E4I8HhCfCq5GcsbGfslfSdGyU-1JNVfmbmBjhPpfv8UiZO-IAqZDiQcC0tny",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2019",
    participants: { current: 45, max: 48 },
    status: "request",
    verified: true,
  },
  {
    id: "7",
    name: "Liga Amadora Radmin",
    description:
      "A porta de entrada para quem está começando no online. Hospedagem via Radmin VPN, ambiente amigável para iniciantes aprenderem a jogar online.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuAdKvKylHnyGfeCgFx3ISvHBf3lZVxI20yanI68h0F2bnCGU-fmRN1nX0mqvqOowv1lLBJjQdm4a0Chehh0MLWh_d4861FIf3jinvApZldlSZnq5jilUJUsZqnmfO3FwyJLOUpCT7DRcC4MxFAbY0ZlB4Y4oqY3bbefjtcq5P7celHdZGqRcPgAMT7jg5LelmDHkHgStXcz2o6fLsu7Owl0D2Kx9Zqarz_AwT_cQjd3vzTuhMbwLybNlm6y4eSfC9Em3hjdjscz-tO7",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2024",
    participants: { current: 50, max: 100 },
    status: "open",
    verified: false,
  },
  {
    id: "8",
    name: "Circuito Manual PES",
    description:
      "Para os puristas do gameplay. Obrigatório o uso de passe e chute manual (sem assistência). Peneira exigente para avaliar o nível de simulação do candidato.",
    logo: "http://googleusercontent.com/profile/picture/8",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2021",
    participants: { current: 12, max: 16 },
    status: "request",
    verified: true,
  },
  {
    id: "9",
    name: "Draft Liga de Ferro",
    description:
      "Economia hardcore. Você começa com um time default da Master Liga (Castolo, Minanda, etc) e precisa farmar dinheiro ganhando jogos para comprar craques.",
    logo: "http://googleusercontent.com/profile/picture/9",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2017",
    participants: { current: 120, max: 128 },
    status: "open",
    verified: true,
  },
  {
    id: "10",
    name: "Copa ZeroTier de Fim de Semana",
    description:
      "Torneio rápido de tiro curto que acontece todo final de semana usando conexão ZeroTier. Sem painel financeiro, escolheu o time, jogou.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo0",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2025",
    participants: { current: 14, max: 16 },
    status: "open",
    verified: false,
  },
  {
    id: "11",
    name: "Elite X1 Pro Circuit",
    description:
      "Apenas para jogadores nível Elite. Se você não tem pelo menos 60% de win rate em outras ligas parceiras, seu pedido será recusado automaticamente.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo1",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2020",
    participants: { current: 15, max: 20 },
    status: "request",
    verified: true,
  },
  {
    id: "12",
    name: "Liga da Madrugada",
    description:
      "Trabalha de dia e só pode jogar de madrugada? Essa é sua liga. Jogos marcardos exclusivamente entre 23h e 04h. Regras flexíveis e muita resenha.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo2",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2023",
    participants: { current: 38, max: 40 },
    status: "open",
    verified: false,
  },
  {
    id: "13",
    name: "Torneio Vanilla 2006",
    description:
      "Proibido qualquer tipo de patch de atualização de elencos. Jogamos com o PES 6 puro (Adriano 99 Shot Power). Retrô na essência.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo3",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2016",
    participants: { current: 22, max: 32 },
    status: "request",
    verified: true,
  },
  {
    id: "14",
    name: "Liga dos Galácticos",
    description:
      "Master Liga com injeção financeira alta. Todo mundo tem timaço. Se você gosta de jogar com elencos super estrelados e partidas cheias de gols, entre agora.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo4",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2022",
    participants: { current: 55, max: 64 },
    status: "open",
    verified: false,
  },
  {
    id: "15",
    name: "Sindicato do 2v2 (Coop)",
    description:
      "Comunidade focada exclusivamente no modo cooperativo 2v2. Traga seu parceiro de zaga ou encontre um no nosso servidor do Discord. Necessário aprovação.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo5",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2024",
    participants: { current: 12, max: 16 },
    status: "request",
    verified: true,
  },
  {
    id: "16",
    name: "Campeonato de Seleções O-Edit",
    description:
      "Jogamos com patchs editados no O-Edit com foco em seleções nacionais alternativas e times da série C e D. Só as pérolas do futebol.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo6",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2021",
    participants: { current: 18, max: 24 },
    status: "open",
    verified: false,
  },
  {
    id: "17",
    name: "Defensores do Host",
    description:
      "Liga com regras rígidas de fair play. Proibido fazer gol de bug, macetes conhecidos da engine ou enrolar tocando bola na zaga. Sujeito a banimento.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo7",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2018",
    participants: { current: 28, max: 32 },
    status: "request",
    verified: true,
  },
  {
    id: "18",
    name: "Torneio de Inverno X1",
    description:
      "Inscrições abertas para o campeonato semestral! Tiro curto, fase de grupos e mata-mata. Sem compromisso de longo prazo, ideal para jogadores casuais.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo8",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2026",
    participants: { current: 40, max: 64 },
    status: "open",
    verified: false,
  },
  {
    id: "19",
    name: "Academia de Base PES",
    description:
      "Liderada por veteranos do cenário, é uma federação focada em treinar novos jogadores de Master Liga. Aceitamos pedidos de novatos dispostos a aprender o painel.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuANdqVDOtUQ-ZXmOzZT7hHSr5TyCKoCDLzqVuh_AOKGeOuWjW7bHwM_BqgCsmYsKMVi0IVy-od7tnKhQ9XRuFshQt-y1XnhN0zXz8MQSI4ONtPON0SH-aceHYduWWXFpVKysvZ5PWOtvTZeZV1RNRpvAqhyGMRZhdQk7t2FSEk2HeOohWCE0hD2rsqlaxJaw4QdZ381jAFrHHdIpVOSQsk5iSdvJ-Sy8QgUJ0Cifii3rMjbWIPXoF-seHIzxQDu9Kn2XfPQxzFcAoo9",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2025",
    participants: { current: 20, max: 30 },
    status: "request",
    verified: false,
  },
  {
    id: "20",
    name: "Copa dos Campeões Lendas",
    description:
      "O auge da Master Liga. Reúne apenas os campeões das divisões de elite de outras federações parceiras. Mercado fechado, apenas leilão entre os tops.",
    logo: "https://lh3.googleusercontent.com/aida-public/AB6AXuCm75xH65Jgq8C4sT3lyWTsDElpQkblndbplFBlhr8gLUHspAIwX4R_cUkNF5CrWo55dNeuQwmh8ccTJByW6MO3POmRlA3DuRtcV-ggRqZVZuKhxIrv2lycSL2yde8-GtwMjz_iClRsXHC_m69_j-jaoYGVMlNQWBbxGdwxa_UME9l3YxwBUzfc5cwDU742FFVSBKL8L4AGEK1_AMVnpzpP6nZYttqLG4tkJUotmOMFKC30DoS9lJDZGzHZJR3biW6WyAodetcK1sU0",
    bgImage:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g",
    established: "2015",
    participants: { current: 16, max: 16 },
    status: "request",
    verified: true,
  },
];

export default function FederationsGrid() {
  return (
    <>
      <div className="flex flex-col lg:items-center gap-4 justify-between lg:group-data-[state=expanded]/sidebar-wrapper:flex-col lg:group-data-[state=expanded]/sidebar-wrapper:items-start lg:group-data-[state=collapsed]/sidebar-wrapper:flex-row xl:group-data-[state=expanded]/sidebar-wrapper:flex-row lg:flex-row xl:flex-row">
        <h3 className="text-xl font-heading font-bold tracking-tight text-foreground flex gap-1 justify-between sm:block">
          FEDERAÇÕES DISPONÍVEIS{" "}
          <span className="text-muted-foreground ml-2 font-normal">(20)</span>
        </h3>

        <div className="flex gap-4 items-center flex-col sm:flex-row sm:justify-between">
          <span className="text-xs text-muted-foreground uppercase font-bold tracking-widest flex items-center gap-2 justify-between w-full sm:w-fit ">
            Ordenar Por:
            
          </span>

          <AuctionFiltersSidebar />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {federationsData.map(
          (
            {
              bgImage,
              logo,
              established,
              name,
              description,
              participants,
              status,
            },
            index,
          ) => (
            <div
              key={index}
              className="group relative rounded-xl overflow-hidden bg-card border border-border/50 min-h-80 flex flex-col isolate hover:border-primary/40 hover:shadow-[0_0_30px_hsl(var(--primary)/0.1)] transition-all duration-500"
            >
              <div className="absolute inset-0 z-0">
                <img
                  alt="Background da Federação"
                  className="w-full h-full object-cover group-hover:opacity-80 group-hover:scale-105 transition-all duration-700 ease-out"
                  src={bgImage}
                />
                <div className="absolute inset-0 bg-linear-to-t from-card via-card/90 to-card/60"></div>
              </div>

              <div className="relative z-10 p-6 flex flex-col flex-1">
                <div className="flex justify-between items-start mb-4">
                  <img src={logo} alt="" className="size-10 rounded" />

                  <div className="flex items-center gap-1 mb-2 bg-secondary/20 p-1.5 rounded-md border border-secondary w-fit">
                    <span className="text-secondary font-heading font-bold text-[10px] tracking-widest uppercase -mb-0.5">
                      DESDE {established}
                    </span>
                  </div>
                </div>

                <div className="flex-1 mb-6">
                  <h3 className="font-heading text-2xl font-black text-foreground mb-2 drop-shadow-md uppercase italic line-clamp-3 leading-tight">
                    {name}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-4">
                    {description}
                  </p>
                </div>

                <div className="flex flex-col pt-4 border-t-2 border-border gap-4">
                  <img src={logo} alt="" className="size-16 rounded" />

                  <div className="flex items-center justify-between mt-auto">
                    <div className="flex items-center gap-2">
                      <div>
                        <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">
                          Participantes
                        </p>
                        <div className="flex items-center gap-2">
                          <Users className="text-primary w-4 h-4" />
                          <span className="font-heading font-black text-lg text-foreground">
                            {participants.current}/{participants.max}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 items-center">
                      {status === "open" ? (
                        <Button className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 text-sm flex items-center gap-2 rounded-md font-bold transition-colors uppercase font-heading">
                          <Rocket className="w-4 h-4" />
                          Juntar-se a federação
                        </Button>
                      ) : (
                        <Button className="bg-secondary text-secondary-foreground hover:bg-secondary/90 px-4 py-2 text-sm flex items-center gap-2 rounded-md font-bold transition-colors uppercase font-heading">
                          <Send className="w-4 h-4" />
                          Pedir para participar
                        </Button>
                      )}

                      <Button variant={"ghost"} size={"icon"}>
                        <Info />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ),
        )}

        {/* <div className="group relative rounded-xl overflow-hidden bg-card border border-border/50 min-h-[320px] flex flex-col isolate hover:border-destructive/40 hover:shadow-[0_0_30px_hsl(var(--destructive)_/_0.1)] transition-all duration-500">
        <div className="absolute inset-0 z-0">
          <img
            alt="Background da Federação"
            className="w-full h-full object-cover opacity-10 group-hover:opacity-20 group-hover:scale-105 transition-all duration-700 ease-out filter grayscale group-hover:grayscale-0"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/90 to-card/60"></div>
        </div>

        <div className="relative z-10 p-6 flex flex-col flex-1">
          <div className="flex justify-between items-start mb-4">
            <span className="bg-destructive/10 text-destructive border border-destructive/20 text-[10px] font-bold px-2 py-1 rounded-sm uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-sm">
              <Lock className="w-3 h-3" />
              Filiação Fechada
            </span>
          </div>

          <div className="flex-1 mb-6">
            <div className="flex items-center gap-3 mb-2">
              <BadgeCheck className="text-amber-500 w-6 h-6 shrink-0" />
              <h3 className="font-heading text-2xl font-black text-foreground drop-shadow-md uppercase italic leading-tight line-clamp-3">
                Confederação Brasileira de Judô
              </h3>
            </div>
            <p className="text-sm text-muted-foreground line-clamp-2">
              Órgão regulador do Judô no Brasil. Apenas atletas convidados ou
              com índice olímpico podem solicitar filiação neste período.
            </p>
          </div>

          <div className="flex items-center justify-between mt-auto pt-4 border-t border-border/50">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-destructive animate-pulse"></span>
              Abre em: Out/2026
            </div>
            <button className="bg-secondary hover:bg-secondary/80 text-foreground px-4 py-2 text-sm rounded-md border border-border/50 transition-colors flex items-center gap-2 font-bold">
              Acessar Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div> */}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {federationsData.map(
          (
            {
              bgImage,
              logo,
              established,
              name,
              description,
              participants,
              status,
            },
            index,
          ) => (
            <div
              key={index}
              className="group relative rounded-xl overflow-hidden bg-card border border-border/50 min-h-80 flex flex-col isolate hover:border-primary/40 hover:shadow-[0_0_30px_hsl(var(--primary)/0.1)] transition-all duration-500"
            >
              <div className="absolute inset-0 z-0">
                <img
                  alt="Background da Federação"
                  className="w-full h-full object-cover group-hover:opacity-80 group-hover:scale-105 transition-all duration-700 ease-out"
                  src={bgImage}
                />
                <div className="absolute inset-0 bg-linear-to-t from-card via-card/90 to-card/60"></div>
              </div>

              <div className="relative z-10 p-6 flex flex-col flex-1">
                <div className="flex justify-between items-start mb-4">
                  {/* <img src={logo} alt="" className="size-10 rounded" /> */}

                  <div className="flex items-center gap-1 mb-2 bg-secondary/20 p-1.5 rounded-md border border-secondary w-fit">
                    <span className="text-secondary font-heading font-bold text-[10px] tracking-widest uppercase -mb-0.5">
                      DESDE {established}
                    </span>
                  </div>
                </div>

                <div className="flex-1 mb-6">
                  <h3 className="font-heading text-2xl font-black text-foreground mb-2 drop-shadow-md uppercase italic line-clamp-3 leading-tight">
                    {name}
                  </h3>
                  <p className="text-sm text-muted-foreground line-clamp-4">
                    {description}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-auto pt-4 border-t-2 border-border">
                  <div className="flex items-center gap-2">
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground mb-1">
                        Participantes
                      </p>
                      <div className="flex items-center gap-2">
                        <Users className="text-primary w-4 h-4" />
                        <span className="font-heading font-black text-lg text-foreground">
                          {participants.current}/{participants.max}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 items-center">
                    {status === "open" ? (
                      <Button className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 text-sm flex items-center gap-2 rounded-md font-bold transition-colors uppercase font-heading">
                        <Rocket className="w-4 h-4" />
                        Juntar-se a federação
                      </Button>
                    ) : (
                      <Button className="bg-quaternary text-quaternary-foreground hover:bg-quaternary/90 px-4 py-2 text-sm flex items-center gap-2 rounded-md font-bold transition-colors uppercase font-heading">
                        <History className="w-4 h-4" />
                        Pedido Enviado
                      </Button>
                    )}

                    <Button variant={"ghost"} size={"icon"}>
                      <Info />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ),
        )}

        {/* <div className="group relative rounded-xl overflow-hidden bg-card border border-border/50 min-h-[320px] flex flex-col isolate hover:border-destructive/40 hover:shadow-[0_0_30px_hsl(var(--destructive)_/_0.1)] transition-all duration-500">
        <div className="absolute inset-0 z-0">
          <img
            alt="Background da Federação"
            className="w-full h-full object-cover opacity-10 group-hover:opacity-20 group-hover:scale-105 transition-all duration-700 ease-out filter grayscale group-hover:grayscale-0"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuAENspGSQ3YwEwSRaRu7fA_pcqBqviiBbWvygB-Z0bpbA9MqiylHRgAxTqdKQkBdPe32VO1VMSgmejPKvCFiAD0_x7GVMdVd4fsmJHisQCkm-6vwG3ufusi1UpXpzBiPcKnYfMLrzpRUWHhBXbJUTbQRiU62bCSTCMs48DRKUwsLzPnMCNn4RjgyToooicNf8G_ap5jp5i2cRlGRxobkdQTr99fBnSNEYGPzkPZ1bfBumO2qKBHXBuD-G-4PRLADj3AN6OtPme67-g"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-card via-card/90 to-card/60"></div>
        </div>

        <div className="relative z-10 p-6 flex flex-col flex-1">
          <div className="flex justify-between items-start mb-4">
            <span className="bg-destructive/10 text-destructive border border-destructive/20 text-[10px] font-bold px-2 py-1 rounded-sm uppercase tracking-widest flex items-center gap-1.5 w-max backdrop-blur-sm">
              <Lock className="w-3 h-3" />
              Filiação Fechada
            </span>
          </div>

          <div className="flex-1 mb-6">
            <div className="flex items-center gap-3 mb-2">
              <BadgeCheck className="text-amber-500 w-6 h-6 shrink-0" />
              <h3 className="font-heading text-2xl font-black text-foreground drop-shadow-md uppercase italic leading-tight line-clamp-3">
                Confederação Brasileira de Judô
              </h3>
            </div>
            <p className="text-sm text-muted-foreground line-clamp-2">
              Órgão regulador do Judô no Brasil. Apenas atletas convidados ou
              com índice olímpico podem solicitar filiação neste período.
            </p>
          </div>

          <div className="flex items-center justify-between mt-auto pt-4 border-t border-border/50">
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-destructive animate-pulse"></span>
              Abre em: Out/2026
            </div>
            <button className="bg-secondary hover:bg-secondary/80 text-foreground px-4 py-2 text-sm rounded-md border border-border/50 transition-colors flex items-center gap-2 font-bold">
              Acessar Portal
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div> */}
      </div>
    </>
  );
}
