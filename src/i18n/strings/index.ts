import app from './app';
import components from './components';

type Dict = Record<string, string>;

const dictionaries: { en: Dict; es: Dict } = {
  en: { ...(app.en as Dict), ...(components.en as Dict) },
  es: { ...(app.es as Dict), ...(components.es as Dict) },
};

export default dictionaries;
