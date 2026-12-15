/**
 * Safety briefing shown before the risky moments of a pool ("vaquinha"): creating one (owner)
 * and seeing the Pix key to pay (contributor). Web and API read it from here; Android gets it
 * from the API, so there is one text to review. Any change to the text needs a new version:
 * people then see the briefing again, and the acceptance on record names what they read.
 */
export type SafetyBriefingRole = 'owner' | 'contributor';

export interface SafetyBriefingStep {
  readonly title: string;
  readonly paragraphs: readonly string[];
}

export interface SafetyBriefingQuiz {
  readonly question: string;
  readonly options: readonly { readonly id: string; readonly text: string }[];
  readonly correctOptionId: string;
  /** Shown after any answer, right or wrong. */
  readonly explanation: string;
}

export interface SafetyBriefing {
  readonly role: SafetyBriefingRole;
  readonly version: string;
  readonly title: string;
  readonly steps: readonly SafetyBriefingStep[];
  readonly quiz: SafetyBriefingQuiz;
  /** What the person declares when finishing; stored with the version and the date. */
  readonly acknowledgement: string;
}

export const SAFETY_BRIEFING_VERSION = '2026-12-15';

const noMoneyHere: SafetyBriefingStep = {
  title: 'O app não mexe em dinheiro',
  paragraphs: [
    'O Pix vai direto da conta de quem contribui para a conta do dono da lista. O app só mostra a chave e anota o que cada pessoa declara.',
    'Ninguém do app vai pedir dinheiro, senha, código por SMS ou comprovante para outro número. Se alguém pedir em nome do app, é golpe.',
  ],
};

const briefings: Record<SafetyBriefingRole, SafetyBriefing> = {
  contributor: {
    role: 'contributor',
    version: SAFETY_BRIEFING_VERSION,
    title: 'Antes de contribuir: 4 cuidados rápidos',
    steps: [
      noMoneyHere,
      {
        title: 'Confirme que é mesmo o seu amigo',
        paragraphs: [
          'Golpistas criam contas com o nome e a foto de pessoas conhecidas. O nome que aparece aqui não prova quem está do outro lado.',
          'Antes de aceitar uma amizade ou de pagar, confirme com a pessoa por um canal que vocês já usavam: uma ligação, pessoalmente ou o número de sempre. Nunca pelo contato que veio junto com o convite.',
          'Uma mensagem no WhatsApp não é garantia: contas de WhatsApp também são clonadas. Para dinheiro, prefira ouvir a voz da pessoa ou falar pessoalmente.',
          'Conhece outros amigos dela? Chequem entre vocês se a conta no app é mesmo dela antes de contribuir.',
        ],
      },
      {
        title: 'Confira o nome no Pix antes de pagar',
        paragraphs: [
          'Pague só pela chave ou pelo QR code que aparece na vaquinha, dentro da lista do dono. Desconfie de Pix enviado por qualquer outra pessoa, mesmo um amigo, para "juntar o dinheiro" ou "fazer a surpresa".',
          'Quando você cola a chave ou lê o QR code, o seu banco mostra o nome de quem vai receber, antes de confirmar.',
          'Esse nome tem que bater com o do seu amigo e com o recebedor que aparece aqui. Se for diferente, não pague: fale com o amigo por fora do app.',
        ],
      },
      {
        title: 'Desconfie de pressa e de pedidos por mensagem',
        paragraphs: [
          'Ninguém precisa da sua contribuição para agora. Pressa é a principal ferramenta do golpe.',
          'Pare se a chave mudou há pouco (o app avisa), se alguém pedir para pagar em outra chave, adiantar um valor ou mandar comprovante por mensagem.',
          'Quer combinar uma surpresa com outros amigos? Combinem por fora do app, no grupo de conversa de vocês. Ninguém precisa recolher o dinheiro: cada um paga direto na vaquinha.',
          'Achou estranho? Não pague e denuncie a lista pelo site do app, em "Denunciar esta lista". Se já pagou, fale com o seu banco o quanto antes e peça a devolução pelo MED, o mecanismo de devolução do Pix para golpes.',
        ],
      },
    ],
    quiz: {
      question:
        'Você vai pagar o Pix da vaquinha e o banco mostra um nome de recebedor diferente do nome do seu amigo. O que você faz?',
      options: [
        { id: 'pay', text: 'Pago assim mesmo, o app já conferiu tudo.' },
        { id: 'stop', text: 'Paro e confirmo com o amigo por ligação ou pessoalmente.' },
        { id: 'receipt', text: 'Pago e mando o comprovante para o número que me pediu.' },
      ],
      correctOptionId: 'stop',
      explanation:
        'O app não confere pagamentos. Nome diferente é motivo para parar e falar com o amigo por um canal que vocês já usavam.',
    },
    acknowledgement:
      'Entendi que o app não movimenta dinheiro nem garante pagamentos, e que cabe a mim confirmar a identidade do meu amigo e conferir o nome do recebedor antes de pagar.',
  },
  owner: {
    role: 'owner',
    version: SAFETY_BRIEFING_VERSION,
    title: 'Antes de criar a vaquinha: 4 cuidados rápidos',
    steps: [
      noMoneyHere,
      {
        title: 'A vaquinha aparece só para amigos confirmados',
        paragraphs: [
          'Quem tem só o link da lista vê o presente, mas não vê a sua chave Pix. Para contribuir, a pessoa precisa ser sua amiga aqui no app.',
          'Só aceite e envie convites de amizade para quem você confirmou por um canal que vocês já usavam. Se aparecer alguém estranho, remova a amizade.',
        ],
      },
      {
        title: 'Facilite a conferência para os seus amigos',
        paragraphs: [
          'Use uma chave aleatória: ela não expõe seus dados pessoais.',
          'Use como recebedor o mesmo nome que o seu banco mostra. Seus amigos vão conferir esse nome antes de pagar.',
          'Avise sobre a vaquinha por um canal conhecido e nunca peça, por mensagem, para pagarem em outra chave. Se alguém disser que está juntando o dinheiro por você, lembre que o Pix certo é só o da vaquinha.',
        ],
      },
      {
        title: 'Proteja a sua conta e confirme pelo extrato',
        paragraphs: [
          'Se a sua chave mudar, você recebe um e-mail e os seus amigos veem um aviso por 24 horas. Se não foi você, troque a senha na hora.',
          'Só confirme uma contribuição depois de ver o valor no extrato do seu banco. A declaração no app não é comprovante.',
        ],
      },
    ],
    quiz: {
      question:
        'Chega um pedido de amizade de alguém com o nome e a foto da sua prima, dizendo que trocou de número. O que você faz?',
      options: [
        { id: 'accept', text: 'Aceito, o nome e a foto batem.' },
        {
          id: 'verify',
          text: 'Antes de aceitar, confirmo com ela por um contato que eu já tinha.',
        },
        { id: 'later', text: 'Aceito agora e vejo depois se era ela.' },
      ],
      correctOptionId: 'verify',
      explanation:
        'Nome e foto são fáceis de copiar. A amizade libera a sua vaquinha e a sua chave Pix, então confirme por um canal antigo antes de aceitar.',
    },
    acknowledgement:
      'Entendi que o app não movimenta dinheiro nem garante pagamentos, que devo aceitar como amigos só pessoas que confirmei por fora e confirmar contribuições só depois de ver o valor no meu banco.',
  },
};

export function safetyBriefing(role: SafetyBriefingRole): SafetyBriefing {
  return briefings[role];
}

export function isSafetyBriefingAnswerCorrect(role: SafetyBriefingRole, optionId: string): boolean {
  return briefings[role].quiz.correctOptionId === optionId;
}
