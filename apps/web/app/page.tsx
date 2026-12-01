const domainColors = {
  identity: { bg: "#EEEDFE", c: "#3C3489", dark: "#26215C", darkc: "#CECBF6" },
  season: { bg: "#E1F5EE", c: "#085041", dark: "#04342C", darkc: "#9FE1CB" },
  squad: { bg: "#FAEEDA", c: "#633806", dark: "#412402", darkc: "#FAC775" },
  match: { bg: "#FAECE7", c: "#712B13", dark: "#4A1B0C", darkc: "#F5C4B3" },
  market: { bg: "#E6F1FB", c: "#0C447C", dark: "#042C53", darkc: "#B5D4F4" },
  finance: { bg: "#EAF3DE", c: "#27500A", dark: "#173404", darkc: "#C0DD97" },
  draft: { bg: "#FBEAF0", c: "#72243E", dark: "#4B1528", darkc: "#F4C0D1" },
  gamification: {
    bg: "#F1EFE8",
    c: "#444441",
    dark: "#2C2C2A",
    darkc: "#D3D1C7",
  },
  system: { bg: "#FCEBEB", c: "#791F1F", dark: "#501313", darkc: "#F7C1C1" },
} as const;
const domainLabel = {
  identity: "Identidade",
  season: "Temporada",
  squad: "Elenco",
  match: "Partidas",
  market: "Mercado",
  finance: "Financeiro",
  draft: "Draft",
  gamification: "Gamificação",
  system: "Sistema",
} as const;

const tables = [
  {
    name: "users",
    domain: "identity",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "email", t: "text unique" },
      { k: "", n: "avatarUrl", t: "text?" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
  },
  {
    name: "communities",
    domain: "identity",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "ownerId", t: "uuid → users" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "slug", t: "text unique" },
      { k: "", n: "logoUrl", t: "text?" },
      { k: "", n: "description", t: "text?" },
      { k: "", n: "planTier", t: "enum" },
      { k: "", n: "isPublic", t: "bool" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
    enums: ["planTier: free | pro | club"],
  },
  {
    name: "community_members",
    domain: "identity",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "fk", n: "userId", t: "uuid → users" },
      { k: "fk", n: "clubId", t: "uuid? → clubs" },
      { k: "", n: "role", t: "enum" },
      { k: "", n: "joinedAt", t: "timestamp" },
    ],
    enums: ["role: owner | admin | commissioner | member"],
  },
  {
    name: "clubs",
    domain: "identity",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "logoUrl", t: "text?" },
      { k: "", n: "primaryColor", t: "text?" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
  },
  {
    name: "seasons",
    domain: "season",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "number", t: "int" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "startDate", t: "date?" },
      { k: "", n: "endDate", t: "date?" },
      { k: "", n: "patchUsed", t: "text?" },
    ],
    enums: ["status: draft | active | finished"],
  },
  {
    name: "competitions",
    domain: "season",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "divisionLevel", t: "int?" },
      { k: "", n: "promotionSlots", t: "int?" },
      { k: "", n: "relegationSlots", t: "int?" },
      { k: "", n: "pointsWin", t: "int default 3" },
      { k: "", n: "pointsDraw", t: "int default 1" },
      { k: "", n: "tiebreaker", t: "jsonb" },
    ],
    enums: ["type: league | cup | group_stage"],
  },
  {
    name: "standings",
    domain: "season",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "competitionId", t: "uuid → competitions" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "", n: "position", t: "int" },
      { k: "", n: "played", t: "int" },
      { k: "", n: "won", t: "int" },
      { k: "", n: "drawn", t: "int" },
      { k: "", n: "lost", t: "int" },
      { k: "", n: "goalsFor", t: "int" },
      { k: "", n: "goalsAgainst", t: "int" },
      { k: "", n: "points", t: "int" },
      { k: "", n: "form", t: "text[]" },
    ],
  },
  {
    name: "cup_rounds",
    domain: "season",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "competitionId", t: "uuid → competitions" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "roundNumber", t: "int" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "legsCount", t: "int default 1" },
    ],
    enums: ["type: group | round_of_16 | quarter | semi | final"],
  },
  {
    name: "cup_group_standings",
    domain: "season",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "cupRoundId", t: "uuid → cup_rounds" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "", n: "groupName", t: "text" },
      { k: "", n: "played", t: "int" },
      { k: "", n: "won", t: "int" },
      { k: "", n: "drawn", t: "int" },
      { k: "", n: "lost", t: "int" },
      { k: "", n: "points", t: "int" },
    ],
  },
  {
    name: "players",
    domain: "squad",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "position", t: "enum" },
      { k: "", n: "overall", t: "int" },
      { k: "", n: "pace", t: "int" },
      { k: "", n: "shooting", t: "int" },
      { k: "", n: "passing", t: "int" },
      { k: "", n: "dribbling", t: "int" },
      { k: "", n: "defending", t: "int" },
      { k: "", n: "physical", t: "int" },
      { k: "", n: "nationality", t: "text?" },
      { k: "", n: "realClub", t: "text?" },
      { k: "", n: "photoUrl", t: "text?" },
      { k: "", n: "rarity", t: "enum" },
      { k: "", n: "isRetired", t: "bool" },
    ],
    enums: ["position: GK|DEF|MID|FWD", "rarity: common|rare|epic|legend"],
  },
  {
    name: "club_players",
    domain: "squad",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "acquiredPrice", t: "numeric?" },
      { k: "", n: "salary", t: "numeric?" },
      { k: "", n: "isOnLoan", t: "bool" },
      { k: "fk", n: "loanFromClubId", t: "uuid? → clubs" },
      { k: "", n: "loanEndsAt", t: "date?" },
      { k: "", n: "isActive", t: "bool" },
      { k: "", n: "releaseClause", t: "numeric?" },
    ],
  },
  {
    name: "player_skills",
    domain: "squad",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "", n: "skillName", t: "text" },
      { k: "", n: "isUnlocked", t: "bool" },
      { k: "", n: "unlockedAt", t: "timestamp?" },
    ],
  },
  {
    name: "player_training",
    domain: "squad",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "clubPlayerId", t: "uuid → club_players" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "skillName", t: "text" },
      { k: "", n: "weeksRequired", t: "int" },
      { k: "", n: "weeksCompleted", t: "int" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "startedAt", t: "timestamp" },
      { k: "", n: "completedAt", t: "timestamp?" },
      { k: "", n: "accelerated", t: "bool" },
    ],
    enums: ["status: in_progress | completed | cancelled"],
  },
  {
    name: "matches",
    domain: "match",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "competitionId", t: "uuid → competitions" },
      { k: "fk", n: "cupRoundId", t: "uuid? → cup_rounds" },
      { k: "fk", n: "homeClubId", t: "uuid → clubs" },
      { k: "fk", n: "awayClubId", t: "uuid → clubs" },
      { k: "", n: "homeScore", t: "int?" },
      { k: "", n: "awayScore", t: "int?" },
      { k: "", n: "roundNumber", t: "int?" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "scheduledAt", t: "timestamp?" },
      { k: "fk", n: "registeredBy", t: "uuid? → users" },
      { k: "fk", n: "approvedBy", t: "uuid? → users" },
      { k: "", n: "registrationMethod", t: "enum" },
    ],
    enums: [
      "status: scheduled|pending_approval|confirmed|conflict",
      "registrationMethod: manual|ai_text|ai_image",
    ],
  },
  {
    name: "match_events",
    domain: "match",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "matchId", t: "uuid → matches" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "minute", t: "int?" },
    ],
    enums: ["type: goal|assist|yellow|red|own_goal"],
  },
  {
    name: "match_conflicts",
    domain: "match",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "matchId", t: "uuid → matches" },
      { k: "fk", n: "reportedBy", t: "uuid → users" },
      { k: "", n: "reportedScore", t: "text" },
      { k: "", n: "reason", t: "text?" },
      { k: "", n: "status", t: "enum" },
      { k: "fk", n: "resolvedBy", t: "uuid? → users" },
      { k: "", n: "resolvedAt", t: "timestamp?" },
    ],
    enums: ["status: open | resolved | dismissed"],
  },
  {
    name: "auctions",
    domain: "market",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "fk", n: "createdBy", t: "uuid → users" },
      { k: "", n: "startingBid", t: "numeric" },
      { k: "", n: "reservePrice", t: "numeric?" },
      { k: "", n: "minIncrement", t: "numeric" },
      { k: "", n: "currentBid", t: "numeric?" },
      { k: "fk", n: "currentBidderId", t: "uuid? → clubs" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "startsAt", t: "timestamp" },
      { k: "", n: "endsAt", t: "timestamp" },
      { k: "fk", n: "winnerClubId", t: "uuid? → clubs" },
      { k: "", n: "finalPrice", t: "numeric?" },
    ],
    enums: ["status: scheduled|active|finished|cancelled"],
  },
  {
    name: "auction_bids",
    domain: "market",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "auctionId", t: "uuid → auctions" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "", n: "amount", t: "numeric" },
      { k: "", n: "bidAt", t: "timestamp" },
    ],
  },
  {
    name: "transfer_windows",
    domain: "market",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "startsAt", t: "timestamp" },
      { k: "", n: "endsAt", t: "timestamp" },
      { k: "", n: "isActive", t: "bool" },
    ],
  },
  {
    name: "transfer_proposals",
    domain: "market",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "fromClubId", t: "uuid → clubs" },
      { k: "fk", n: "toClubId", t: "uuid → clubs" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "offeredAmount", t: "numeric?" },
      { k: "", n: "offeredPlayerIds", t: "uuid[]?" },
      { k: "", n: "isLoan", t: "bool" },
      { k: "", n: "loanMonths", t: "int?" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "proposedAt", t: "timestamp" },
      { k: "", n: "respondedAt", t: "timestamp?" },
      { k: "", n: "message", t: "text?" },
    ],
    enums: [
      "type: sale|loan|swap",
      "status: pending|accepted|rejected|countered",
    ],
  },
  {
    name: "club_finances",
    domain: "finance",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "initialBudget", t: "numeric" },
      { k: "", n: "currentBudget", t: "numeric" },
      { k: "", n: "totalSpent", t: "numeric" },
      { k: "", n: "totalSalary", t: "numeric" },
      { k: "", n: "totalIncome", t: "numeric" },
      { k: "", n: "salaryCapUsed", t: "numeric?" },
    ],
  },
  {
    name: "financial_transactions",
    domain: "finance",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "amount", t: "numeric" },
      { k: "", n: "relatedId", t: "uuid?" },
      { k: "", n: "description", t: "text" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
    enums: [
      "type: auction_win|transfer_fee|salary|bonus|penalty|budget_adjustment",
    ],
  },
  {
    name: "draft_configs",
    domain: "draft",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "seasonId", t: "uuid → seasons" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "positionRules", t: "jsonb" },
      { k: "", n: "ovrRules", t: "jsonb" },
      { k: "", n: "budgetPerClub", t: "numeric?" },
      { k: "", n: "budgetOverrides", t: "jsonb?" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "scheduledAt", t: "timestamp?" },
    ],
    enums: [
      "type: auction|snake|position_snake",
      "status: draft|ready|running|done",
    ],
  },
  {
    name: "draft_pool_players",
    domain: "draft",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "draftConfigId", t: "uuid → draft_configs" },
      { k: "fk", n: "playerId", t: "uuid → players" },
      { k: "fk", n: "preassignedClubId", t: "uuid? → clubs" },
      { k: "", n: "addedBy", t: "enum" },
    ],
    enums: ["addedBy: admin|system"],
  },
  {
    name: "squad_composition_rules",
    domain: "draft",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "draftConfigId", t: "uuid → draft_configs" },
      { k: "fk", n: "competitionId", t: "uuid? → competitions" },
      { k: "", n: "position", t: "enum" },
      { k: "", n: "minCount", t: "int" },
      { k: "", n: "maxCount", t: "int" },
      { k: "", n: "ovrMin", t: "int?" },
      { k: "", n: "ovrMax", t: "int?" },
      { k: "", n: "requiredCount", t: "int" },
    ],
  },
  {
    name: "missions",
    domain: "gamification",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid? → communities" },
      { k: "", n: "name", t: "text" },
      { k: "", n: "description", t: "text" },
      { k: "", n: "conditionType", t: "enum" },
      { k: "", n: "conditionData", t: "jsonb" },
      { k: "", n: "rewardType", t: "enum" },
      { k: "", n: "rewardData", t: "jsonb" },
      { k: "", n: "isGlobal", t: "bool" },
      { k: "", n: "isRecurring", t: "bool" },
      { k: "", n: "expiresAt", t: "timestamp?" },
    ],
    enums: [
      "conditionType: auto|manual",
      "rewardType: trophy|budget_bonus|badge",
    ],
  },
  {
    name: "member_missions",
    domain: "gamification",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "missionId", t: "uuid → missions" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "", n: "status", t: "enum" },
      { k: "", n: "progress", t: "jsonb?" },
      { k: "", n: "completedAt", t: "timestamp?" },
    ],
    enums: ["status: in_progress|completed|claimed"],
  },
  {
    name: "trophies",
    domain: "gamification",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "clubId", t: "uuid → clubs" },
      { k: "fk", n: "seasonId", t: "uuid? → seasons" },
      { k: "fk", n: "competitionId", t: "uuid? → competitions" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "label", t: "text" },
      { k: "", n: "awardedAt", t: "timestamp" },
    ],
    enums: ["type: champion|runner_up|top_scorer|fair_play|mission|custom"],
  },
  {
    name: "notifications",
    domain: "system",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "userId", t: "uuid → users" },
      { k: "fk", n: "communityId", t: "uuid? → communities" },
      { k: "", n: "type", t: "enum" },
      { k: "", n: "title", t: "text" },
      { k: "", n: "body", t: "text" },
      { k: "", n: "relatedId", t: "uuid?" },
      { k: "", n: "isRead", t: "bool" },
      { k: "", n: "channel", t: "enum" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
    enums: [
      "type: match|auction|transfer|mission|system",
      "channel: in_app|whatsapp|telegram|push",
    ],
  },
  {
    name: "audit_log",
    domain: "system",
    fields: [
      { k: "pk", n: "id", t: "uuid" },
      { k: "fk", n: "communityId", t: "uuid → communities" },
      { k: "fk", n: "actorId", t: "uuid → users" },
      { k: "", n: "action", t: "text" },
      { k: "", n: "targetTable", t: "text" },
      { k: "", n: "targetId", t: "uuid" },
      { k: "", n: "before", t: "jsonb?" },
      { k: "", n: "after", t: "jsonb?" },
      { k: "", n: "createdAt", t: "timestamp" },
    ],
  },
] as const;

export default function Page() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen gap-8 p-24">
      <div className="grid grid-cols-4 gap-6">
        {tables.map((table, index) => (
          <SchemaTable key={index} table={table} />
        ))}
      </div>
    </main>
  );
}

function SchemaTable({ table }) {
  const getDotClass = (k) => {
    if (k === "pk") return "pk-dot";
    if (k === "fk") return "fk-dot";
    return "plain-dot";
  };

  const getNameClass = (k) => {
    if (k === "pk") return "field-name field-pk";
    if (k === "fk") return "field-name field-fk";
    return "field-name";
  };

  return (
    <div className="flex flex-col w-full max-w-sm rounded-xl border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
      {/* Cabeçalho da Tabela */}
      <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
        <span className="text-base font-semibold tracking-tight">
          {table.name}
        </span>

        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border bg-background shadow-sm domain-${table.domain}`}
        >
          {domainLabel[table.domain] || table.domain}
        </span>
      </div>

      {/* Corpo da Tabela */}
      <div className="flex flex-col gap-1 p-4">
        {table.fields.map((field, index) => (
          <div
            key={index}
            className="flex items-center justify-between rounded-md px-2 py-1.5 transition-colors hover:bg-muted/50"
          >
            {/* Lado Esquerdo: Ponto + Nome */}
            <div className="flex items-center gap-2.5">
              {/* Mantive sua função e adicionei classes base para garantir que o ponto tenha tamanho e formato */}
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${getDotClass(field.k)}`}
              ></span>
              <span className={`text-sm font-medium ${getNameClass(field.k)}`}>
                {field.n}
              </span>
            </div>

            {/* Lado Direito: Tipo do campo (usando font-mono para destacar o tipo de dado) */}
            <span className="text-xs font-mono text-muted-foreground">
              {field.t}
            </span>
          </div>
        ))}

        {/* Seção de Enums (se houver) */}
        {table.enums && table.enums.length > 0 && (
          <>
            <div className="my-2 h-px w-full bg-border"></div>
            <div className="flex flex-col gap-1.5 px-2 py-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Valores (Enum)
              </span>
              {table.enums.map((enumItem, index) => (
                <div
                  key={`enum-${index}`}
                  className="flex items-center gap-2 text-sm text-foreground/80 pl-1"
                >
                  <span className="h-1 w-1 shrink-0 rounded-full bg-border"></span>
                  {enumItem}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
