import { Ionicons } from '@expo/vector-icons';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useContext, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Share,
  TextInput,
  View,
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

const Backdrop = styled.View`
  flex: 1;
  justify-content: flex-end;
  background-color: rgba(15,23,42,0.5);
`;

const Sheet = styled.View`
  height: 78%;
  border-top-left-radius: 24px;
  border-top-right-radius: 24px;
  padding: 20px;
  background-color: ${({ theme }) => theme.portal.card};
`;

const SheetHeader = styled.View`
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom-width: 1px;
  border-bottom-color: ${({ theme }) => theme.portal.border};
`;

const SheetTitle = styled.Text`
  flex: 1;
  color: ${({ theme }) => theme.portal.text};
  font-size: 18px;
  font-weight: 900;
  margin-right: 12px;
`;

const CommentRow = styled.View`
  padding: 14px 0;
  border-bottom-width: 1px;
  border-bottom-color: ${({ theme }) => theme.portal.border};
`;

const CommentAuthor = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 13px;
  font-weight: 900;
`;

const CommentBody = styled.Text`
  color: ${({ theme }) => theme.portal.text};
  font-size: 14px;
  line-height: 20px;
  margin-top: 4px;
`;

const EmptyComments = styled.Text`
  color: ${({ theme }) => theme.portal.muted};
  text-align: center;
  margin-top: 28px;
`;

const Composer = styled.View`
  flex-direction: row;
  align-items: flex-end;
  padding-top: 12px;
  border-top-width: 1px;
  border-top-color: ${({ theme }) => theme.portal.border};
`;

const ComposerInput = styled.TextInput`
  flex: 1;
  min-height: 44px;
  max-height: 100px;
  border-radius: 16px;
  padding: 11px 14px;
  color: ${({ theme }) => theme.portal.text};
  background-color: ${({ theme }) => theme.portal.page};
`;

const SendButton = styled.TouchableOpacity`
  width: 42px;
  height: 42px;
  border-radius: 21px;
  align-items: center;
  justify-content: center;
  margin-left: 8px;
  background-color: ${({ theme }) => theme.portal.primary};
`;

export default function NewsEngagementBar({ news, compact = false }) {
  const theme = useTheme();
  const { user, profileName } = useContext(AuthContext);
  const [likes, setLikes] = useState(0);
  const [commentsCount, setCommentsCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const newsId = news?.id;
  const likesPath = newsId ? collection(firestore, 'noticias', newsId, 'likes') : null;
  const commentsPath = newsId ? collection(firestore, 'noticias', newsId, 'comments') : null;

  useEffect(() => {
    if (!newsId) return undefined;
    const stopLikes = onSnapshot(likesPath, snapshot => setLikes(snapshot.size), () => {});
    const stopComments = onSnapshot(commentsPath, snapshot => setCommentsCount(snapshot.size), () => {});
    const stopUserLike = user?.uid
      ? onSnapshot(doc(likesPath, user.uid), snapshot => setLiked(snapshot.exists()), () => setLiked(false))
      : undefined;
    return () => {
      stopLikes();
      stopComments();
      stopUserLike?.();
    };
  }, [newsId, user?.uid]);

  useEffect(() => {
    if (!commentsOpen || !commentsPath) return undefined;
    setCommentsLoading(true);
    const stop = onSnapshot(query(commentsPath, orderBy('createdAt', 'desc')), snapshot => {
      setComments(snapshot.docs.map(row => ({ id: row.id, ...row.data() })));
      setCommentsLoading(false);
    }, error => {
      setCommentsLoading(false);
      Alert.alert('Comentários indisponíveis', error.message || 'Não foi possível carregar os comentários.');
    });
    return stop;
  }, [commentsOpen, newsId]);

  const requireUser = () => {
    if (user?.uid) return true;
    Alert.alert('Entre na sua conta', 'Faça login para curtir ou comentar nesta notícia.');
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

  const submitComment = async () => {
    const body = commentText.trim();
    if (!requireUser() || !commentsPath || !body) return;
    setSending(true);
    try {
      await addDoc(commentsPath, {
        uid: user.uid,
        author: profileName || user.displayName || user.email?.split('@')[0] || 'Cidadão',
        text: body,
        createdAt: serverTimestamp(),
      });
      setCommentText('');
    } catch (error) {
      Alert.alert('Não foi possível comentar', error.message || 'Tente novamente.');
    } finally {
      setSending(false);
    }
  };

  const iconSize = compact ? 19 : 20;
  return (
    <>
      <Actions>
        <Action onPress={toggleLike} accessibilityRole="button" accessibilityLabel={liked ? 'Descurtir notícia' : 'Curtir notícia'}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={iconSize} color={liked ? '#e5484d' : theme.portal.primary} />
          {likes > 0 ? <Count>{likes}</Count> : null}
        </Action>
        <Action onPress={shareNews} accessibilityRole="button" accessibilityLabel="Compartilhar notícia">
          <Ionicons name="share-social-outline" size={iconSize} color={theme.portal.primary} />
        </Action>
        <Action onPress={() => setCommentsOpen(true)} accessibilityRole="button" accessibilityLabel="Ver comentários">
          <Ionicons name="chatbubble-outline" size={iconSize} color={theme.portal.primary} />
          {commentsCount > 0 ? <Count>{commentsCount}</Count> : null}
        </Action>
      </Actions>
      <Modal visible={commentsOpen} transparent animationType="slide" onRequestClose={() => setCommentsOpen(false)}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Backdrop>
            <Sheet>
              <SheetHeader>
                <SheetTitle numberOfLines={1}>Comentários</SheetTitle>
                <Action onPress={() => setCommentsOpen(false)} accessibilityLabel="Fechar comentários">
                  <Ionicons name="close" size={22} color={theme.portal.text} />
                </Action>
              </SheetHeader>
              {commentsLoading ? <ActivityIndicator style={{ marginTop: 24 }} color={theme.portal.primary} /> : null}
              <FlatList
                data={comments}
                keyExtractor={item => item.id}
                keyboardShouldPersistTaps="handled"
                ListEmptyComponent={!commentsLoading ? <EmptyComments>Seja a primeira pessoa a comentar.</EmptyComments> : null}
                renderItem={({ item }) => <CommentRow><CommentAuthor>{item.author || 'Cidadão'}</CommentAuthor><CommentBody>{item.text}</CommentBody></CommentRow>}
              />
              <Composer>
                <ComposerInput
                  value={commentText}
                  onChangeText={setCommentText}
                  placeholder={user ? 'Escreva um comentário…' : 'Entre para comentar'}
                  placeholderTextColor={theme.portal.muted}
                  multiline
                  maxLength={1000}
                  editable={!sending}
                />
                <SendButton onPress={submitComment} disabled={sending} accessibilityLabel="Enviar comentário">
                  {sending ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="send" size={17} color="#fff" />}
                </SendButton>
              </Composer>
            </Sheet>
          </Backdrop>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}
