import { Helmet } from "react-helmet-async";

export function JsonLdScript({ id, schema }: { id: string; schema: unknown }) {
  return (
    <Helmet>
      <script type="application/ld+json" id={id}>
        {JSON.stringify(schema)}
      </script>
    </Helmet>
  );
}
