import { ref, query, orderByKey, limitToLast, onValue } from 'firebase/database';
import { db } from '../../fire';
import firebaseObjectToArray from '../../helpers/firebaseObjectToArray';

export const HORSES_ACTIONS = {
  SET_HORSES: 'SET_HORSES',
  SET_SELECTED_HORSE: 'SET_SELECTED_HORSE',
  UNSET_SELECTED_HORSE: 'UNSET_SELECTED_HORSE',
};

export const fetchHorses = () => (dispatch) => {
  const horsesRef = query(ref(db, 'horses'), orderByKey(), limitToLast(100));
  onValue(horsesRef, (snapshot) => {
    const horses = firebaseObjectToArray(snapshot);
    dispatch({
      type: HORSES_ACTIONS.SET_HORSES,
      horses,
    });
  });
};

export const unsetSelectedHorse = () => (dispatch) => {
  dispatch({
    type: HORSES_ACTIONS.UNSET_SELECTED_HORSE,
  });
};
