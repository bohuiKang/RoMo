package com.romo.common.config;

import com.romo.BackendApplication;
import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(
    classes = BackendApplication.class,
    webEnvironment = SpringBootTest.WebEnvironment.NONE,
    properties = {
        "spring.datasource.url=jdbc:h2:mem:test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "SPRING_DATASOURCE_USERNAME=sa",
        "SPRING_DATASOURCE_PASSWORD=",
        "AWS_ACCESS_KEY=dummy",
        "AWS_SECRET_ACCESS_KEY=dummy"
    }
)
@ActiveProfiles("dev")
class HikariConfigTest {

    @Autowired
    private DataSource dataSource;

    @Test
    @DisplayName("Binds application-dev.yml Hikari settings to the data source")
    void testHikariConfigBinding() {
        assertThat(dataSource).isInstanceOf(HikariDataSource.class);
        HikariDataSource hikariDataSource = (HikariDataSource) dataSource;

        // Verify fallback values when no Hikari environment variables are set.
        assertThat(hikariDataSource.getMaximumPoolSize()).isEqualTo(50);
        assertThat(hikariDataSource.getMinimumIdle()).isEqualTo(10);
        assertThat(hikariDataSource.getConnectionTimeout()).isEqualTo(30000);
        assertThat(hikariDataSource.getMaxLifetime()).isEqualTo(1800000);
        assertThat(hikariDataSource.getIdleTimeout()).isEqualTo(600000);
    }
}
