import './react-global';
import './bundle.js';
import './tokens.css';

export const DS = window.DUMBBELFitDesignSystem_f5dbb7;
if (DS.__errors?.length) console.error('[design-system]', DS.__errors);
export default DS;
