import { Ionicons } from '@expo/vector-icons';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import {
  Alert,
  Share,
} from 'react-native';
import styled, { useTheme } from 'styled-components/native';
import { firestore } from '../../services/firebaseConfig';
import { AuthContext } from '../context/AuthContext';

const Actions = styled.View`
  flex-direction: row;
  align-items: center;
  gap: 10px;
  padding: 8px 0 2px;
`;

const Action = styled.TouchableOpacity`
  min-width: 42px;
  height: 38px;
  padding: 0 9px;
  border-radius: 19px;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  background-color: ${({ theme }) => theme.portal.card};
  border-width: 1px;
  border-color: ${({ theme }) => theme.portal.border};
`;

const Count = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  font-size: 11px;
  font-weight: 800;
  margin-left: 5px;
`;

export default function NewsEngagementBar({ news, compact = false }) {
  const theme = useTheme();
  const { user } = useContext(AuthContext);
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const newsId = news?.id;
  const likesPath = newsId ? collection(firestore, 'noticias', newsId, 'likes') : null;

  useEffect(() => {
    if (!newsId) return undefined;
    const stopLikes = onSnapshot(likesPath, snapshot => setLikes(snapshot.size), () => {});
    const stopUserLike = user?.uid
      ? onSnapshot(doc(likesPath, user.uid), snapshot => setLiked(snapshot.exists()), () => setLiked(false))
      : undefined;
    return () => {
      stopLikes();
      stopUserLike?.();
    };
  }, [likesPath, newsId, user?.uid]);

  const requireUser = () => {
    if (user?.uid) return true;
    Alert.alert('Entre na sua conta', 'Faça login para curtir esta notícia.');
    return false;
  };

  const toggleLike = async () => {
    if (!requireUser() || !likesPath) return;
    try {
      const likeRef = doc(likesPath, user.uid);
      if (liked) await deleteDoc(likeRef);
      else await setDoc(likeRef, { uid: user.uid, createdAt: serverTimestamp() });
    } catch (error) {
      Alert.alert('Não foi possível curtir', error.message || 'Tente novamente.');
    }
  };

  const shareNews = async () => {
    const title = news?.titulo || news?.title?.rendered || 'Notícia';
    const url = news?.link || '';
    try {
      await Share.share({ message: `${title}${url ? `\n\nLeia mais em: ${url}` : ''}`, url, title });
    } catch (error) {
      Alert.alert('Compartilhamento indisponível', error.message || 'Tente novamente.');
    }
  };

  const iconSize = compact ? 19 : 20;
  return (
    <Actions>
      <Action onPress={toggleLike} accessibilityRole="button" accessibilityLabel={liked ? 'Descurtir notícia' : 'Curtir notícia'}>
        <Ionicons name={liked ? 'heart' : 'heart-outline'} size={iconSize} color={liked ? '#e5484d' : theme.portal.primary} />
        {likes > 0 ? <Count>{likes}</Count> : null}
      </Action>
      <Action onPress={shareNews} accessibilityRole="button" accessibilityLabel="Compartilhar notícia">
        <Ionicons name="share-social-outline" size={iconSize} color={theme.portal.primary} />
      </Action>
    </Actions>
  );
}
