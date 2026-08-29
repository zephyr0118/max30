import { useState } from 'react';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { AppTextInput, EmptyState, FieldLabel, PrimaryButton, ScreenScrollView, SectionCard } from '../components/ui';
import { useAppData } from '../context/AppContext';
import { useAppPalette } from '../theme';
import { BodyMetric } from '../types';
import { localDateKey } from '../utils/date';

function getMetricTitle(item: BodyMetric) {
  if (typeof item.waist === 'number') {
    return `${item.date} · ${item.weight.toFixed(1)} kg / ${item.waist.toFixed(1)} cm`;
  }

  return `${item.date} · ${item.weight.toFixed(1)} kg`;
}

export function MetricsScreen() {
  const { state, actions } = useAppData();
  const palette = useAppPalette();
  const [date, setDate] = useState(localDateKey());
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [bodyFat, setBodyFat] = useState('');
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState('');

  const pickPhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('权限不足', '请先允许访问相册后再选择照片。');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
    });

    if (!result.canceled) {
      setPhotoUri(result.assets[0].uri);
    }
  };

  return (
    <ScreenScrollView>
      <SectionCard title="新增身体记录" subtitle="建议每周至少记录一次体重。腰围、体脂和照片都可以按你的习惯选填。">
        <FieldLabel label="日期（YYYY-MM-DD）" />
        <AppTextInput onChangeText={setDate} value={date} />
        <FieldLabel label="体重（kg）" />
        <AppTextInput keyboardType="decimal-pad" onChangeText={setWeight} value={weight} />
        <FieldLabel label="腰围（cm，可选）" />
        <AppTextInput keyboardType="decimal-pad" onChangeText={setWaist} value={waist} />
        <FieldLabel label="体脂率（可选）" />
        <AppTextInput keyboardType="decimal-pad" onChangeText={setBodyFat} value={bodyFat} />
        <FieldLabel label="备注" />
        <AppTextInput
          multiline
          onChangeText={setNote}
          style={{ minHeight: 110, textAlignVertical: 'top' }}
          value={note}
        />
        <View style={styles.actionRow}>
          <PrimaryButton label="选择照片" onPress={pickPhoto} variant="outline" />
          <PrimaryButton
            label="保存记录"
            onPress={() => {
              if (!weight) {
                Alert.alert('信息不完整', '请至少填写体重。');
                return;
              }

              actions.addMetric({
                date,
                weight: Number(weight),
                waist: waist ? Number(waist) : undefined,
                bodyFat: bodyFat ? Number(bodyFat) : undefined,
                photoUri: photoUri || undefined,
                note,
              });

              setWeight('');
              setWaist('');
              setBodyFat('');
              setNote('');
              setPhotoUri('');
              Alert.alert('已保存', '这次身体记录已经加入趋势统计。');
            }}
          />
        </View>
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.previewImage} /> : null}
      </SectionCard>

      {!state.bodyMetrics.length ? (
        <EmptyState
          title="还没有身体数据"
          description="先记一条体重也可以，后面再按需要补充腰围、体脂和照片。"
        />
      ) : (
        state.bodyMetrics.map((item) => (
          <SectionCard key={item.id} subtitle={item.note || '无备注'} title={getMetricTitle(item)}>
            <Text style={{ color: palette.subtext }}>
              体脂率：{item.bodyFat ? `${item.bodyFat.toFixed(1)}%` : '未记录'}
            </Text>
            {item.photoUri ? <Image source={{ uri: item.photoUri }} style={styles.historyImage} /> : null}
            <PrimaryButton compact label="删除记录" onPress={() => actions.deleteMetric(item.id)} variant="ghost" />
          </SectionCard>
        ))
      )}
    </ScreenScrollView>
  );
}

const styles = StyleSheet.create({
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  previewImage: {
    width: '100%',
    aspectRatio: 1.4,
    borderRadius: 22,
  },
  historyImage: {
    width: '100%',
    aspectRatio: 1.4,
    borderRadius: 20,
  },
});
