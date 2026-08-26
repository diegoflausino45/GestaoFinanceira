/**
 * O Supabase devolve os erros de autenticação em inglês — e, nos limites de
 * tentativa, com um número de segundos variável no meio da frase. Traduz o que
 * o usuário consegue agir e deixa passar intacto o que não conhecemos.
 */
const MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'Email ou senha incorretos.',
  'Email not confirmed': 'Confirme seu email antes de entrar. Verifique sua caixa de entrada.',
  'User already registered': 'Já existe uma conta com esse email.',
  'Email logins are disabled': 'O login por email está desativado neste projeto.',
  'Signup requires a valid password': 'Informe uma senha.',
  'Anonymous sign-ins are disabled': 'Informe email e senha para entrar.',
}

export function authErrorMessage(message: string): string {
  const known = MESSAGES[message]
  if (known) return known

  // Falhas de rede chegam como o erro cru do fetch.
  if (/failed to fetch|networkerror|network request failed/i.test(message)) {
    return 'Não foi possível conectar. Verifique sua internet e tente de novo.'
  }

  // "For security purposes, you can only request this after 41 seconds."
  const wait = message.match(/after (\d+) seconds?/i)
  if (wait) return `Muitas tentativas. Aguarde ${wait[1]} segundos e tente de novo.`

  if (/rate limit|too many requests/i.test(message)) {
    return 'Muitas tentativas seguidas. Aguarde um minuto e tente de novo.'
  }

  if (/password should be at least (\d+)/i.test(message)) {
    const min = message.match(/at least (\d+)/i)?.[1]
    return `A senha precisa ter pelo menos ${min} caracteres.`
  }

  return message
}
