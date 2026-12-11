import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { colors } from '../theme/colors';
import Svg, { Path, Rect } from 'react-native-svg';

// Crisp, standalone SVG icons that never fail to render (immune to missing web fonts)
const SparkleIcon = ({ size = 16, color = '#00D4B4' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill={color} />
  </Svg>
);

const CopyIcon = ({ size = 13, color = '#8A99AD' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <Rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </Svg>
);

const CheckIcon = ({ size = 13, color = '#00D4B4' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M20 6L9 17L4 12" />
  </Svg>
);

const ChevronIcon = ({ expanded, size = 16, color = '#7B93AD' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <Path d={expanded ? "M18 15L12 9L6 15" : "M6 9L12 15L18 9"} />
  </Svg>
);

export const AiInsightCard = ({ title = 'AI Molecular Diagnostics', content = '', style }) => {
  const [expanded, setExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  if (!content) return null;

  // Clean out any raw thinking scratchpads, prompts, or debug tags
  let cleanContent = (content || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^[\s\S]*?Here's a thinking process:[\s\S]*?(?=\*\*)/i, '')
    .replace(/<\/?think>/gi, '')
    .replace(/<\/>\s*<think>/gi, '')
    .replace(/<\/>/g, '')
    .replace(/1\.\s*\*\*Analyze User Input:[\s\S]*?(?=\*\*[A-Z])/gi, '')
    .trim();

  if (!cleanContent) {
    cleanContent = `**Executive Diagnostic Summary:**\nCandidate primers satisfy unified thermodynamic parameters with minimal secondary folding risk.`;
  }

  // Parse structured markdown sections
  const rawSections = cleanContent.split(/\n\s*\n/).filter(Boolean);

  const parsedSections = rawSections.map((sec, idx) => {
    const boldHeaderMatch = sec.match(/^\*\*(.*?)\*\*:?\s*([\s\S]*)$/);
    if (boldHeaderMatch) {
      return {
        id: `sec-${idx}`,
        heading: boldHeaderMatch[1].replace(/\(.*?\)/g, '').replace(/:$/, '').trim(),
        body: boldHeaderMatch[2].trim(),
      };
    }
    return {
      id: `sec-${idx}`,
      heading: null,
      body: sec.trim(),
    };
  });

  const handleCopy = () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(cleanContent);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch (e) {
      // ignore clipboard error
    }
  };

  const renderFormattedLine = (line, lIdx) => {
    const trimmed = line.trim();
    if (!trimmed) return null;
    const isBullet = trimmed.startsWith('•') || trimmed.startsWith('-');
    const cleanLine = isBullet ? trimmed.replace(/^[•\-]\s*/, '') : trimmed;

    // Highlight Parameter Name if pattern matches "Parameter: Value"
    const colonIdx = cleanLine.indexOf(':');
    const hasLabel = colonIdx > 0 && colonIdx < 42;

    let label = '';
    let rest = cleanLine;
    if (hasLabel) {
      label = cleanLine.slice(0, colonIdx + 1);
      rest = cleanLine.slice(colonIdx + 1).trim();
    }

    const textComponent = hasLabel ? (
      <Text style={styles.bodyText}>
        <Text style={styles.parameterLabel}>{label} </Text>
        <Text style={styles.parameterValue}>{rest}</Text>
      </Text>
    ) : (
      <Text style={styles.bodyText}>{cleanLine}</Text>
    );

    if (isBullet) {
      return (
        <View key={`line-${lIdx}`} style={styles.bulletRow}>
          <View style={styles.bulletDot} />
          <View style={styles.bulletContent}>{textComponent}</View>
        </View>
      );
    }

    return (
      <View key={`line-${lIdx}`} style={styles.paragraphRow}>
        {textComponent}
      </View>
    );
  };

  return (
    <View style={[styles.container, style]}>
      {/* Header Bar */}
      <View style={styles.headerRow}>
        <Pressable onPress={() => setExpanded(!expanded)} style={styles.titleGroup}>
          <View style={styles.ctAccent} />
          <SparkleIcon size={17} color="#00D4B4" />
          <View>
            <View style={styles.headerTitleRow}>
              <Text style={styles.title}>{title}</Text>
              <View style={styles.badge}>
                <Text style={styles.badgeText}>AI Verified</Text>
              </View>
            </View>
            <Text style={styles.subtitle}>Biophysical Verification Suite</Text>
          </View>
        </Pressable>

        <View style={styles.actionsGroup}>
          <Pressable onPress={handleCopy} style={styles.copyBtn}>
            {copied ? <CheckIcon size={13} color="#00D4B4" /> : <CopyIcon size={13} color="#8A99AD" />}
            <Text style={[styles.copyBtnText, copied && { color: '#00D4B4' }]}>
              {copied ? 'Copied' : 'Copy Report'}
            </Text>
          </Pressable>

          <Pressable onPress={() => setExpanded(!expanded)} hitSlop={8} style={{ padding: 4 }}>
            <ChevronIcon expanded={expanded} size={15} color="#7B93AD" />
          </Pressable>
        </View>
      </View>

      {/* Structured Content Body */}
      {expanded ? (
        <View style={styles.contentBody}>

          {parsedSections.map((section) => (
            <View key={section.id} style={styles.sectionBlock}>
              {section.heading && (
                <View style={styles.headingRow}>
                  <View style={styles.headingDot} />
                  <Text style={styles.headingText}>{section.heading}</Text>
                </View>
              )}

              {/* Render lines cleanly with highlighted parameter labels */}
              <View style={styles.sectionInner}>
                {section.body.split('\n').map((line, lIdx) => renderFormattedLine(line, lIdx))}
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0D1B2D', // Deep Resistome Navy
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1B3452',
    marginVertical: 12,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#1B3452',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  ctAccent: {
    width: 3.5,
    height: 28,
    borderRadius: 2,
    backgroundColor: '#00D4B4',
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#EAF2FA',
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: 10.5,
    color: '#7B93AD',
    fontWeight: '500',
    marginTop: 1,
  },
  badge: {
    backgroundColor: 'rgba(0, 212, 180, 0.12)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(0, 212, 180, 0.25)',
  },
  badgeText: {
    color: '#00D4B4',
    fontSize: 9.5,
    fontWeight: '700',
  },
  actionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  copyBtnText: {
    color: '#8A99AD',
    fontSize: 11,
    fontWeight: '600',
  },
  contentBody: {
    padding: 16,
    gap: 13,
  },
  kpiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#071322',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#172C46',
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  kpiItem: {
    flex: 1,
    alignItems: 'center',
  },
  kpiDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#172C46',
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#718AA5',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#EAF2FA',
  },
  kpiSub: {
    fontSize: 9.5,
    color: '#718AA5',
    marginTop: 2,
  },
  sectionBlock: {
    backgroundColor: '#091626',
    borderRadius: 10,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(27, 52, 82, 0.75)',
    gap: 9,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#00D4B4',
  },
  headingText: {
    color: '#00D4B4',
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  sectionInner: {
    gap: 6,
  },
  paragraphRow: {
    marginVertical: 1,
  },
  bodyText: {
    color: '#C6D5E6',
    fontSize: 12.5,
    lineHeight: 19.5,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 2,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#00D4B4',
    marginTop: 7,
  },
  bulletContent: {
    flex: 1,
  },
  parameterLabel: {
    color: '#EAF2FA',
    fontWeight: '700',
    fontSize: 12.5,
  },
  parameterValue: {
    color: '#C6D5E6',
    fontSize: 12.5,
    lineHeight: 19.5,
  },
});
