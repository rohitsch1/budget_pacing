import type { Region } from './types';

/** "EMI" is everyday language in India and unknown almost everywhere else. */
export function loanWords(region: Region) {
  return region === 'IN'
    ? { one: 'EMI', many: 'EMIs', title: 'EMIs', bills: 'Bills & EMIs', planned: 'bill/EMI' }
    : { one: 'loan payment', many: 'loan payments', title: 'Loan payments', bills: 'Bills & loans', planned: 'bill or loan' };
}
