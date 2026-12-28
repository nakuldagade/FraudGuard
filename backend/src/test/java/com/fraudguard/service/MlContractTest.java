package com.fraudguard.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fraudguard.dto.MlScoreRequest;
import com.fraudguard.dto.MlScoreResponse;
import com.networknt.schema.JsonSchema;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SpecVersion;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import org.junit.jupiter.api.Test;

// The Java side of contracts/ml-score.schema.json (the Python side is ml-service/tests/test_contract.py).
// No Spring, no Docker.
class MlContractTest {

    // The schema validator still works with Jackson 2 trees; the app itself uses Jackson 3, so its classes go through that one
    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final tools.jackson.databind.ObjectMapper APP_MAPPER = new tools.jackson.databind.ObjectMapper();
    private static final JsonNode CONTRACT = load();

    private static JsonNode load() {
        try {
            return MAPPER.readTree(Files.readString(Path.of("..", "contracts", "ml-score.schema.json")));
        } catch (Exception e) {
            throw new IllegalStateException("cannot read contracts/ml-score.schema.json (run tests from backend/)", e);
        }
    }

    private static JsonSchema schema(String name) throws Exception {
        // A tiny wrapper schema that points at one definition inside the contract
        JsonNode wrapper = MAPPER.readTree("{\"$defs\":" + CONTRACT.get("$defs") + ",\"$ref\":\"#/$defs/" + name + "\"}");
        return JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V202012).getSchema(wrapper);
    }

    // What the app would send, as a tree the validator understands
    private static JsonNode sent(MlScoreRequest request) throws Exception {
        return MAPPER.readTree(APP_MAPPER.writeValueAsString(request));
    }

    private static MlScoreResponse received(JsonNode json) {
        return APP_MAPPER.readValue(json.toString(), MlScoreResponse.class);
    }

    private static Set<String> names(JsonNode object) {
        Set<String> out = new HashSet<>();
        for (Iterator<String> it = object.fieldNames(); it.hasNext(); ) {
            out.add(it.next());
        }
        return out;
    }

    private static MlScoreRequest request(Double zScore, Long secondsSincePrevious) {
        return new MlScoreRequest("t-1", 5000.0, 14, 7, 7, 6, 98.5, zScore, secondsSincePrevious, true, true, true);
    }

    @Test
    void serialisedRequestValidatesAgainstTheContract() throws Exception {
        JsonNode json = sent(request(2619.96, 5L));

        assertThat(schema("ScoreRequest").validate(json)).isEmpty();
    }

    @Test
    void requestWithNoHistoryValidatesBecauseNullsAreAllowed() throws Exception {
        JsonNode json = sent(request(null, null));

        assertThat(json.get("amount_z_score").isNull()).isTrue();   // sent as an explicit null, not omitted
        assertThat(schema("ScoreRequest").validate(json)).isEmpty();
    }

    @Test
    void requestFieldNamesMatchTheContractExactly() throws Exception {
        Set<String> sent = names(sent(request(1.0, 1L)));

        assertThat(sent).isEqualTo(names(CONTRACT.at("/$defs/ScoreRequest/properties")));
    }

    @Test
    void contractExamplesAreValidAndTheResponseExampleParsesIntoTheJavaRecord() throws Exception {
        assertThat(schema("ScoreRequest").validate(CONTRACT.at("/examples/request"))).isEmpty();
        assertThat(schema("ScoreRequest").validate(CONTRACT.at("/examples/requestFirstEverTransaction"))).isEmpty();
        assertThat(schema("ScoreResponse").validate(CONTRACT.at("/examples/response"))).isEmpty();

        MlScoreResponse parsed = received(CONTRACT.at("/examples/response"));
        assertThat(parsed.transactionId()).isEqualTo("t-1");
        assertThat(parsed.anomalyScore()).isEqualTo(0.81);
        assertThat(parsed.modelVersion()).isEqualTo("isoforest-v1");
        assertThat(parsed.featureSchemaVersion()).isEqualTo("1");
    }

    @Test
    void responseWithExtraFieldsStillParsesSoPythonCanAddFieldsLater() throws Exception {
        JsonNode withExtra = MAPPER.readTree(
                "{\"transaction_id\":\"t\",\"anomaly_score\":0.2,\"model_version\":\"m\",\"feature_schema_version\":\"1\",\"new_field\":1}");

        assertThat(schema("ScoreResponse").validate(withExtra)).isEmpty();
        assertThat(received(withExtra).anomalyScore()).isEqualTo(0.2);
    }
}
