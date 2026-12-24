/**
 * Privacy policy, terms of use and the account deletion page, as data so each locale is one file
 * and the pages stay plain renderers (ADR-0029). The operator's name and contact e-mail are not
 * written here: they come from the server's environment at request time (`LegalContext`).
 *
 * Keep this file in step with docs/privacy/data-map.md and docs/privacy/play-data-safety.md.
 */

export type LegalContext = {
  /** Who runs the service (the controller under LGPD art. 5, VI). */
  operator: string;
  /** The channel for data subjects (LGPD art. 18 and Resolução CD/ANPD nº 2/2022, art. 11 § 1º). */
  contactEmail: string;
};

export type LegalSection = {
  heading: string;
  paragraphs?: string[];
  items?: string[];
};

export type LegalDocument = {
  title: string;
  description: string;
  updatedAt: string;
  sections: LegalSection[];
};

/** Bump when the text changes in substance, and tell users by e-mail when it matters (terms § 11). */
const updatedAt = '2026-12-24';

export const legalPtBR = {
  footer: {
    label: 'Rodapé',
    privacy: 'Privacidade',
    terms: 'Termos de uso',
    deleteAccount: 'Excluir conta',
    developedBy: 'por',
    developerName: 'DC Works',
  },
  updatedAt: (date: string) => `Última atualização: ${date}`,
  contactLabel: 'Contato',
  signUpNotice: {
    before: 'Ao criar a conta, você concorda com os ',
    terms: 'termos de uso',
    middle: ' e declara ter lido a ',
    privacy: 'política de privacidade',
    after: '.',
  },
  deletion: {
    signedInAction: 'Você está conectado. Use o botão abaixo para receber o e-mail de confirmação.',
    signInAction: 'Entrar para excluir a conta',
    noAccess: (email: string) =>
      `Não consegue entrar? Escreva para ${email} a partir do e-mail cadastrado pedindo a exclusão. Respondemos em até 15 dias.`,
  },

  privacy: (ctx: LegalContext): LegalDocument => ({
    title: 'Política de privacidade',
    description:
      'Quais dados o Wish2Friends guarda, por quê, por quanto tempo e como você os controla.',
    updatedAt,
    sections: [
      {
        heading: '1. Quem cuida dos seus dados',
        paragraphs: [
          `O Wish2Friends (site e app Android) é mantido por ${ctx.operator}, que é o controlador dos dados pessoais tratados aqui, nos termos da Lei Geral de Proteção de Dados (LGPD, Lei nº 13.709/2018).`,
          `Para qualquer assunto de privacidade, inclusive pedidos sobre os seus direitos, escreva para ${ctx.contactEmail}. Como agente de tratamento de pequeno porte, o serviço não indica um encarregado (Resolução CD/ANPD nº 2/2022, art. 11); este e-mail é o canal de comunicação com você.`,
        ],
      },
      {
        heading: '2. O que guardamos',
        items: [
          'Conta: nome (pode ser um apelido), e-mail, se o e-mail foi confirmado e, se você entrar com o Google, só o identificador da sua conta Google. Não guardamos sua foto do Google nem os tokens de acesso dela. Sua senha é guardada só como hash (Argon2id); nunca a vemos.',
          'O que você cria: listas, itens, links e preços, reservas que você faz (e se você marcou que já comprou), convites, pedidos de amizade e amizades, as pessoas que você bloqueia, links de outras lojas que você sugere nos itens de amigos (com o preço que você informar e a data), denúncias que você envia, os bilhetes que você escreve para acompanhar presentes, os avisos por e-mail que você liga e quando enviamos o último.',
          'Feedback sobre o app: o tipo (erro, ideia, elogio ou outro), o texto que você escreve, a primeira parte do endereço da página de onde veio (por exemplo, /listas), se veio do site ou do app Android e a versão do app. Se você estiver conectado, o feedback fica ligado à sua conta; se marcar que podemos responder, usamos o e-mail da conta só para isso. Sem conta, a mensagem chega sem nome. Não guardamos IP nem navegador.',
          'Vaquinha: se você cadastrar dados Pix, guardamos a chave, o nome do recebedor e a cidade, além de um histórico de alterações com a chave mascarada. Só aceitamos chave aleatória: não pedimos nem guardamos CPF, e uma chave de CPF, CNPJ, celular ou e-mail ficaria visível para quem vê a vaquinha. Nas vaquinhas, guardamos as contribuições que seus amigos declaram (valor, mensagem e se é anônima).',
          'Dados técnicos: sessões (só a validade; não guardamos seu endereço IP nem o navegador) e registros de acesso ao servidor (endereço da página, horário e resultado, sem IP e sem navegador).',
          'No celular, o app guarda os tokens de acesso criptografados com o Android Keystore e uma cópia das telas que você abriu, para funcionar sem conexão. Esses dados são apagados quando você sai da conta ou desinstala o app e ficam fora do backup do Android.',
        ],
        paragraphs: [
          'Não coletamos localização, contatos, fotos do aparelho, identificadores de publicidade nem dados de navegação em outros sites. Não usamos cookies de análise ou de publicidade: o único cookie é o de sessão, necessário para você continuar conectado.',
        ],
      },
      {
        heading: '3. Para que usamos e com qual base legal',
        items: [
          'Prestar o serviço (contas, listas, reservas, amizades, vaquinhas, alertas de queda de preço por e-mail): execução de contrato (LGPD art. 7º, V).',
          'Exibir seus dados Pix nas suas vaquinhas: consentimento (art. 7º, I), que você revoga a qualquer momento removendo os dados em Conta > Pix.',
          'Segurança, prevenção de fraude (por exemplo, o histórico de trocas da chave Pix), moderação de denúncias e registros de acesso: legítimo interesse (art. 7º, IX).',
          'Guardamos só o necessário para essas finalidades e apagamos automaticamente o que passou do prazo (veja a seção 7).',
          'Enviar e-mails da conta (confirmação, redefinição de senha, exclusão, alertas de preço) e os avisos que você ligar em Conta, como o de queda de preço nas listas dos amigos e o desejo da semana. Não enviamos propaganda.',
          'Ler o feedback que você envia para corrigir erros e melhorar o app: legítimo interesse (art. 7º, IX). Responder por e-mail só acontece se você marcar essa opção.',
        ],
      },
      {
        heading: '4. Quem vê o quê',
        items: [
          'Suas listas aparecem para seus amigos e, se você ativar, para quem tiver o link da lista. Itens das listas que seus amigos podem ver também aparecem para eles na página Presentear.',
          'Seus amigos veem quais itens já foram reservados. Você, dono da lista, não vê quem reservou.',
          'Só você vê o que marcou como já comprado. Se você apagar um item que alguém reservou, essa pessoa é avisada de que o item saiu da lista, com o nome dele.',
          'O bilhete que você escreve com um presente só aparece para o amigo, com o seu nome, depois que você disser que entregou o presente.',
          'Quando você sugere outra loja para um item, o dono da lista e os amigos confirmados dele veem o link, o preço que você informou, a data e o seu nome. Quem só tem o link da lista não vê essas sugestões.',
          'Quando você cria um convite de amizade, quem abrir o link, estando conectado, vê seu nome e seu e-mail enquanto o convite puder ser aceito, para confirmar que o convite é seu.',
          'Quando você cria um link de pedido de amizade, quem abrir o link, estando conectado, vê seu nome. Quando você pede a amizade de alguém por um link desses, essa pessoa vê seu nome, seu e-mail e a data do pedido, para confirmar que é você antes de aprovar.',
          'Só você vê quem você bloqueou. A pessoa bloqueada não é avisada.',
          'Quando você adiciona um item com o link de uma loja, o produto pode virar sugestão para outras pessoas com conta, com o nome, a marca, a foto e o link da página da loja, sem dizer quem o adicionou. Descrições pessoais e textos que você escreve nunca viram sugestão.',
          'Seus dados Pix aparecem para quem abre uma vaquinha sua, para que possam pagar diretamente a você.',
          'Contribuições marcadas como anônimas não mostram o nome de quem contribuiu, nem para o dono da vaquinha. O comprovante do banco ainda pode mostrar o nome de quem pagou.',
        ],
      },
      {
        heading: '5. Com quem compartilhamos',
        paragraphs: [
          'Não vendemos nem alugamos dados. Usamos apenas os fornecedores necessários para o serviço funcionar, que tratam os dados em nosso nome:',
        ],
        items: [
          'Cloudflare: proteção e entrega do site (o tráfego passa pela rede dela, que vê o seu endereço IP para bloquear ataques).',
          'Resend: envio dos e-mails da conta (confirmação, redefinição de senha, exclusão, aviso de mudança no Pix e alertas de preço) e dos avisos que você ligar. A Resend guarda cada e-mail enviado, com destinatário, assunto, conteúdo e registro de entrega, por até 30 dias. Por isso os e-mails levam o mínimo: não trazem seu nome, nomes ou preços de itens, nem dados de Pix, e os links de confirmação dentro deles expiram em no máximo 24 horas e só funcionam uma vez. Não usamos rastreamento de abertura nem de cliques.',
          'Google Drive: armazenamento das cópias de segurança. Elas são criptografadas antes de sair do nosso servidor, e só nós temos a chave: o Google guarda os arquivos, mas não consegue ler o que há neles.',
          'Google, como forma de entrar: somente se você escolher entrar com o Google. Nesse caso, o Google confirma quem você é e nos envia seu nome, seu e-mail, se ele foi verificado e um identificador da sua conta Google; guardamos só o identificador, o nome e o e-mail (a foto e os tokens de acesso são descartados). Pedimos apenas esses dados básicos: não acessamos seus contatos, Gmail, Drive nem nada mais da sua conta Google, e, por causa desse acesso, não enviamos ao Google nada do que você faz no Wish2Friends. O Google trata o seu próprio registro desse acesso segundo a política de privacidade dele, como controlador independente. Você pode desconectar o Wish2Friends a qualquer momento nas configurações da sua Conta Google (myaccount.google.com), na área de conexões com apps e serviços de terceiros.',
          'Lojas: quando você cola um link, nosso servidor acessa a página da loja para ler nome, foto e preço. Nenhum dado seu é enviado à loja.',
        ],
      },
      {
        heading: '6. Transferência internacional',
        paragraphs: [
          'A Cloudflare, a Resend e o Google são empresas dos Estados Unidos e podem tratar dados fora do Brasil: a Cloudflare, o tráfego do site; a Resend, os e-mails da conta (endereço de e-mail, assunto e conteúdo descritos acima); o Google, as cópias de segurança, que só saem do nosso servidor já criptografadas. A Cloudflare e a Resend assumem, em seus acordos de tratamento de dados, compromissos contratuais de proteção e segurança dos dados que tratam em nosso nome.',
          'Se você entrar com o Google, a confirmação da sua identidade acontece nos servidores do Google, que também podem estar fora do Brasil, conforme a política de privacidade do Google.',
        ],
      },
      {
        heading: '7. Por quanto tempo',
        items: [
          'Conta e tudo o que você criou: até você excluir a conta.',
          'Sessões: até 30 dias depois do último uso; sessões vencidas são apagadas no dia seguinte.',
          'Links de confirmação e de redefinição de senha: até serem usados ou expirarem (no máximo 24 horas).',
          'Cadastro cujo e-mail nunca foi confirmado: apagado depois de 7 dias.',
          'Convites de amizade: apagados quando vencem (7 dias).',
          'Links de pedido de amizade: até você desligar ou trocar o link, ou vencerem (30 dias). Pedidos de amizade: até serem aprovados ou, sem resposta ou recusados, por 30 dias.',
          'Pessoas que você bloqueou: até você desbloquear, ou até uma das duas contas ser excluída.',
          'Histórico de trocas da chave Pix: 12 meses; o registro mais recente fica enquanto a conta existir, para detectar a próxima troca.',
          'Aviso de que um item reservado saiu da lista: até quem reservou dispensar, no máximo 30 dias.',
          'Bilhetes de presentes: enquanto as duas contas existirem, ou até quem recebeu apagar o texto. Bilhetes nunca entregues: até você apagar ou desistir da reserva, no máximo 12 meses.',
          'Denúncias: até 180 dias depois de resolvidas. A denúncia de um bilhete guarda uma cópia do texto, mesmo que você apague o bilhete.',
          'Feedback: até 180 dias depois de resolvido ou descartado, e no máximo 2 anos.',
          'Registros de acesso ao servidor: até 7 dias.',
          'Cópias de segurança: até 30 dias; depois disso, dados excluídos deixam de existir também nelas.',
          'Contribuições que você declarou em vaquinhas de outras pessoas continuam no registro do dono da vaquinha, sem o seu nome, depois que você exclui a sua conta.',
        ],
      },
      {
        heading: '8. Seus direitos',
        paragraphs: [
          'A LGPD (art. 18) garante a você confirmação, acesso, correção, portabilidade, eliminação, informação sobre compartilhamento e revogação do consentimento. Na prática:',
        ],
        items: [
          'Acesso e portabilidade: Conta > Baixar meus dados gera um arquivo com tudo o que guardamos sobre você.',
          'Correção: edite suas listas e seus dados Pix diretamente; para corrigir nome ou e-mail, escreva para o contato acima.',
          'Eliminação: Conta > Excluir minha conta, ou a página /excluir-conta. A exclusão é confirmada por e-mail e apaga a conta e tudo o que está ligado a ela.',
          `Qualquer outro pedido: ${ctx.contactEmail}. Respondemos em até 15 dias.`,
          'Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD) em gov.br/anpd.',
        ],
      },
      {
        heading: '9. Segurança',
        paragraphs: [
          'Todo o tráfego é criptografado (HTTPS). Senhas são guardadas só como hash, os tokens do app são criptografados no aparelho, e as cópias de segurança ficam em armazenamento criptografado. Nenhum sistema é perfeitamente seguro: se acontecer um incidente que possa causar risco ou dano relevante a você, avisaremos você e a ANPD, como manda o art. 48 da LGPD.',
        ],
      },
      {
        heading: '10. Crianças e adolescentes',
        paragraphs: [
          'O Wish2Friends é destinado a maiores de 18 anos e não deve ser usado por crianças ou adolescentes. Se você souber de uma conta de menor de idade, avise pelo contato acima e ela será excluída.',
        ],
      },
      {
        heading: '11. Mudanças nesta política',
        paragraphs: [
          'Se esta política mudar de forma relevante, avisaremos por e-mail antes de a mudança valer. A data no topo indica a versão atual.',
        ],
      },
    ],
  }),

  terms: (ctx: LegalContext): LegalDocument => ({
    title: 'Termos de uso',
    description: 'As regras para usar o Wish2Friends: contas, listas, reservas e vaquinhas.',
    updatedAt,
    sections: [
      {
        heading: '1. O serviço',
        paragraphs: [
          `O Wish2Friends é um serviço gratuito, sem anúncios, mantido por ${ctx.operator}, para montar listas de desejos e compartilhá-las com amigos. Ao criar uma conta, você aceita estes termos e a política de privacidade.`,
        ],
      },
      {
        heading: '2. Sua conta',
        items: [
          'Você precisa ter 18 anos ou mais.',
          'Use seu nome e um e-mail seu. Você é responsável por manter a senha em segredo e pelo que for feito com a sua conta.',
          'Você pode excluir a conta quando quiser, em Conta > Excluir minha conta.',
        ],
      },
      {
        heading: '3. Vaquinhas: não intermediamos pagamentos',
        items: [
          'O Wish2Friends não recebe, guarda nem repassa dinheiro. Na vaquinha, mostramos os dados Pix que o próprio dono da lista cadastrou, e o pagamento vai direto da sua conta bancária para a dele.',
          'As contribuições exibidas são declarações feitas por quem diz ter pago. Não verificamos pagamentos e não garantimos que um valor declarado foi pago.',
          'Antes de confirmar um Pix, confira no aplicativo do seu banco se o nome do recebedor é de quem você conhece. Avisamos na vaquinha quando a chave Pix foi alterada recentemente.',
          'Desacordos sobre pagamentos são entre quem pagou e quem recebeu. Podemos ajudar com as informações que temos, mas não fazemos estornos.',
        ],
      },
      {
        heading: '4. Produtos, preços e lojas',
        paragraphs: [
          'Nome, foto e preço dos produtos são lidos das páginas das lojas e podem estar desatualizados ou errados. Confira sempre na loja antes de comprar. Não vendemos produtos, não somos parceiros das lojas e não recebemos comissão.',
          'Links de outras lojas sugeridos por usuários não são conferidos pelo Wish2Friends: não verificamos a loja, o vendedor nem o preço informado. Avisamos isso antes de abrir o link; confira por conta própria antes de comprar e denuncie links suspeitos.',
        ],
      },
      {
        heading: '5. O que não é permitido',
        items: [
          'Publicar conteúdo ilegal, ofensivo, discriminatório ou que viole direitos de outras pessoas.',
          'Usar vaquinhas para golpes, para arrecadar em nome de outra pessoa ou para fins que não sejam presentes entre conhecidos.',
          'Cadastrar dados Pix de terceiros.',
          'Tentar acessar contas ou dados de outras pessoas, sobrecarregar o serviço ou coletar dados automaticamente.',
        ],
        paragraphs: [
          'Qualquer pessoa pode denunciar uma lista, um link de outra loja sugerido em um item ou um bilhete que recebeu. Podemos ocultar conteúdo, suspender ou excluir contas que violem estes termos, avisando você sempre que possível.',
        ],
      },
      {
        heading: '6. O que você publica',
        paragraphs: [
          'O conteúdo das suas listas continua sendo seu. Você nos autoriza a guardá-lo e exibi-lo para as pessoas com quem escolheu compartilhar, só para fazer o serviço funcionar.',
        ],
      },
      {
        heading: '7. Disponibilidade',
        paragraphs: [
          'O serviço é oferecido de graça e mantido por uma pessoa. Fazemos o possível para mantê-lo no ar e com cópias de segurança, mas ele pode ficar indisponível, mudar ou deixar de existir. Se o serviço for encerrado, avisaremos com pelo menos 30 dias de antecedência para que você possa baixar seus dados.',
        ],
      },
      {
        heading: '8. Responsabilidade',
        paragraphs: [
          'Nada nestes termos limita direitos que a lei garante a você. Fora disso, não respondemos por pagamentos feitos entre usuários, por informações das lojas nem por conteúdo publicado por outros usuários.',
        ],
      },
      {
        heading: '9. Mudanças nos termos',
        paragraphs: [
          'Se estes termos mudarem de forma relevante, avisaremos por e-mail antes de a mudança valer. Se você não concordar, pode excluir sua conta.',
        ],
      },
      {
        heading: '10. Lei aplicável',
        paragraphs: [
          'Estes termos seguem a lei brasileira. Eventuais disputas podem ser levadas ao foro do seu domicílio.',
        ],
      },
      {
        heading: '11. Contato',
        paragraphs: [`Dúvidas, pedidos e avisos: ${ctx.contactEmail}.`],
      },
    ],
  }),

  deleteAccount: (ctx: LegalContext): LegalDocument => ({
    title: 'Excluir sua conta do Wish2Friends',
    description:
      'Como excluir sua conta do Wish2Friends, no site ou no app Android, e o que acontece com seus dados.',
    updatedAt,
    sections: [
      {
        heading: 'Como pedir',
        items: [
          'Entre na sua conta neste site (a mesma do app Android) e toque em Excluir minha conta, aqui embaixo ou em Conta.',
          'Enviaremos um e-mail para o endereço da conta. Abra o link para confirmar: a exclusão só acontece depois disso.',
          `Sem acesso à conta? Escreva para ${ctx.contactEmail} a partir do e-mail cadastrado.`,
        ],
      },
      {
        heading: 'O que é apagado',
        paragraphs: [
          'Na confirmação, apagamos de imediato sua conta, suas sessões, suas listas e itens, suas reservas, os bilhetes que você escreveu ou recebeu, convites, pedidos de amizade, amizades e bloqueios, os links de outras lojas que você sugeriu, seus dados Pix e o histórico deles, suas vaquinhas e as contribuições recebidas nelas.',
        ],
      },
      {
        heading: 'O que fica, e por quanto tempo',
        items: [
          'Contribuições que você declarou em vaquinhas de outras pessoas ficam no registro do dono, sem o seu nome.',
          'Denúncias que você enviou ficam com a lista, o link ou o texto do bilhete denunciado, sem o seu nome, até 180 dias depois de resolvidas.',
          'Feedback que você enviou fica sem ligação com você (e sem o seu e-mail) até 180 dias depois de resolvido, no máximo 2 anos. Se não quiser que ele fique, peça a remoção pelo e-mail de contato antes de excluir a conta.',
          'Registros de acesso ao servidor (sem IP e sem navegador): até 7 dias.',
          'Cópias de segurança (criptografadas): até 30 dias, quando são substituídas.',
          'E-mails enviados e o registro de envio na Resend: até 30 dias.',
          'No celular, os dados do app somem quando você sai da conta ou desinstala o app.',
        ],
      },
    ],
  }),
};
