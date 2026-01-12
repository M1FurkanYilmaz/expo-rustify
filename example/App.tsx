import { ScrollView, Text, StyleSheet } from "react-native";
import {
  initialize_index,
  add_document,
  search_documents,
  get_document_count,
} from "search-engine";
import { useEffect, useState } from "react";

export default function App() {
  const [logs, setLogs] = useState<string[]>([]);

  useEffect(() => {
    const callRustFunc = async () => {
      try {
        const r1 = await initialize_index();
        console.log("Init:", r1);

        const r2 = await add_document("title", "body");
        console.log("Add:", r2);

        const r3 = await search_documents("parameter");
        console.log("Search:", r3);

        const r4 = await get_document_count();
        console.log("Count:", r4);

        setLogs([r1, r2, r3, r4]);
      } catch (e) {
        console.error(e);
      }
    };
    callRustFunc();
  }, []);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Module API Example</Text>
      {logs.map((l, i) => (
        <Text key={i}>{l}</Text>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 60, paddingHorizontal: 20 },
  header: { fontSize: 20, fontWeight: "bold", marginBottom: 20 },
});
